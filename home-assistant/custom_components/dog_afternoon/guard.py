"""Durable, fail-closed reservation ledger. No Home Assistant dependency."""
import hashlib
import json
import sqlite3


class Blocked(Exception):
    pass


class Ledger:
    def __init__(self, path, config):
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.execute('PRAGMA synchronous=FULL')
        self.db.execute('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, body TEXT)')
        fingerprint = hashlib.sha256(json.dumps(config, sort_keys=True).encode()).hexdigest()
        row = self.db.execute('SELECT body FROM state WHERE id=1').fetchone()
        self._saved_body = row[0] if row else None
        self.config = config
        self.fingerprint = fingerprint
        self.state = json.loads(row[0]) if row else {'fingerprint': fingerprint, 'config': config, 'dogs': {}, 'requests': {}}
        self.configuration_changed = self.state['fingerprint'] != fingerprint
        # Any reservation surviving a restart is ambiguous, even if a later sensor
        # happens to change. Never retry or automatically unlock it.
        for dog in self.state['dogs'].values():
            if dog.get('active'):
                dog['active']['status'] = 'unknown'
        self.save()

    def save(self):
        body = json.dumps(self.state)
        if body == self._saved_body:
            return
        with self.db:
            self.db.execute('INSERT OR REPLACE INTO state VALUES (1, ?)', (body,))
        self._saved_body = body

    def observe(self, dog_id, day, total):
        dog = self.state['dogs'].setdefault(dog_id, {'day': day, 'charged': total, 'observed': total, 'active': None, 'last_request': 0})
        if dog['day'] != day:
            if dog['active']:
                raise Blocked('Unresolved dispense from an earlier day.')
            if day < dog['day']:
                raise Blocked('Clock moved backwards.')
            dog.update(day=day, charged=total, observed=total)
        elif total < dog['observed']:
            raise Blocked('Daily device total decreased unexpectedly.')
        else:
            # Account for outside feeding while reserving unreported commands.
            delta = total - dog['observed']
            active = dog['active']
            covered = min(delta, active.get('unreported', 0)) if active else 0
            if active:
                active['unreported'] -= covered
            dog['charged'] += delta - covered
            dog['observed'] = total
        self.save()
        return dog

    def reserve(self, dog_id, request_id, day, total, last, now, portion, cap, cooldown):
        if self.configuration_changed:
            raise Blocked('Administrator must acknowledge changed server configuration.')
        if request_id in self.state['requests']:
            raise Blocked('Duplicate request.')
        dog = self.observe(dog_id, day, total)
        if dog['active']:
            raise Blocked('A dispense is unresolved.')
        if now - dog['last_request'] < cooldown:
            raise Blocked('Family-wide meal cooldown.')
        if dog['charged'] + portion > cap:
            raise Blocked('Daily allowance exceeded.')
        dog['active'] = {'request_id': request_id, 'time': now, 'last': last,
                         'total': total, 'portion': portion, 'unreported': portion, 'status': 'sent'}
        dog['charged'] += portion
        dog['last_request'] = now
        self.state['requests'][request_id] = dog_id
        self.save()  # Must commit BEFORE any hardware command.

    def unknown(self, dog_id):
        self.state['dogs'][dog_id]['active']['status'] = 'unknown'
        self.save()

    def report(self, dog_id, day, total, last, now, timeout):
        dog = self.observe(dog_id, day, total)
        active = dog['active']
        if not active:
            return dog.get('last_status', 'ready')
        if active['status'] == 'unknown':
            return 'unknown'
        if now - active['time'] > timeout:
            self.unknown(dog_id)
            return 'unknown'
        # Both independent reports must advance. This is reported dispensing,
        # never evidence of consumption or proof of command attribution.
        if last > active['last'] and last >= active['time'] and total >= active['total'] + active['portion']:
            dog['active'] = None
            dog['last_status'] = 'reported'
            dog['last_reported_request'] = active['request_id']
            self.save()
            return 'reported'
        return 'sent'

    def reconcile(self, dog_id, request_id, note):
        dog = self.state['dogs'].get(dog_id, {})
        active = dog.get('active')
        if not active or active['request_id'] != request_id:
            raise Blocked('No matching unresolved request.')
        self.state.setdefault('reconciliations', []).append({
            'dog_id': dog_id, 'request_id': request_id, 'note': note,
            'reserved_grams_retained': active['portion'],
        })
        dog['active'] = None
        dog['last_status'] = 'ready'
        dog['reconciled_request'] = request_id
        self.save()  # Keep charged grams and request IDs, even if no dispense is confirmed.

    def accept_configuration(self):
        if any(dog.get('active') for dog in self.state['dogs'].values()):
            raise Blocked('Reconcile all unresolved requests first.')
        identity_keys = ('dog_id', 'feeder_button', 'daily_grams', 'last_dispensed', 'online')
        def identities(rows):
            return sorted(tuple(row[key] for key in identity_keys) for row in rows)
        if identities(self.state.get('config', [])) != identities(self.config):
            raise Blocked('Changing dog, feeder or telemetry identity requires a separately audited migration.')
        self.state['config'] = self.config
        self.state['fingerprint'] = self.fingerprint
        self.save()
        self.configuration_changed = False
