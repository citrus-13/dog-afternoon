"""Optional guarded meal service. Credentials and actuation stay inside HA."""
import asyncio
from datetime import timedelta
import math
from pathlib import Path
import time

import voluptuous as vol
from homeassistant.auth.permissions.const import POLICY_CONTROL
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import dt as dt_util

from .guard import Blocked, Ledger

DOMAIN = 'dog_afternoon'
DOG = vol.Schema({
    vol.Required('dog_id'): vol.All(str, vol.Match(r'^[a-z][a-z0-9_-]{0,39}$')),
    vol.Required('feeder_button'): vol.All(cv.entity_id, vol.Match(r'^button\.')),
    vol.Required('last_dispensed'): vol.All(cv.entity_id, vol.Match(r'^sensor\.')),
    vol.Required('daily_grams'): vol.All(cv.entity_id, vol.Match(r'^sensor\.')),
    vol.Required('online'): vol.All(cv.entity_id, vol.Match(r'^binary_sensor\.')),
    vol.Required('portion_grams'): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=1000)),
    vol.Required('daily_limit_grams'): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=5000)),
    vol.Optional('cooldown_seconds', default=3600): vol.All(int, vol.Range(min=300)),
    vol.Optional('max_report_age_seconds', default=120): vol.All(int, vol.Range(min=10, max=86400)),
    vol.Optional('report_timeout_seconds', default=120): vol.All(int, vol.Range(min=10, max=300)),
})
CONFIG_SCHEMA = vol.Schema({vol.Optional(DOMAIN): vol.Schema({vol.Required('dogs'): [DOG]})}, extra=vol.ALLOW_EXTRA)
REQUEST = vol.Schema({vol.Required('dog_id'): str,
                      vol.Required('request_id'): vol.All(str, vol.Match(r'^[a-zA-Z0-9_-]{16,80}$'))})


def timestamp(value):
    parsed = dt_util.parse_datetime(str(value))
    if parsed is None or parsed.tzinfo is None:
        raise Blocked('Missing timezone-aware hardware timestamp.')
    return parsed.timestamp()


async def async_setup(hass: HomeAssistant, config):
    if DOMAIN not in config:
        return True
    rows = config[DOMAIN]['dogs']
    dogs = {row['dog_id']: row for row in rows}
    if len(dogs) != len(rows) or len({row['feeder_button'] for row in rows}) != len(rows) or len({key.replace('-', '_') for key in dogs}) != len(rows):
        raise HomeAssistantError('Each dog and feeder must have exactly one mapping.')
    for row in rows:
        if not all(math.isfinite(row[key]) and row[key] > 0 for key in ('portion_grams', 'daily_limit_grams')) or row['portion_grams'] > row['daily_limit_grams']:
            raise HomeAssistantError('Portion exceeds daily allowance.')
    path = hass.config.path('.storage', 'dog_afternoon.sqlite3')
    def open_ledger():
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        return Ledger(path, rows)
    ledger = await hass.async_add_executor_job(open_ledger)
    lock = asyncio.Lock()
    published = {}

    def telemetry(row):
        now = time.time()
        online = hass.states.get(row['online'])
        button = hass.states.get(row['feeder_button'])
        daily = hass.states.get(row['daily_grams'])
        last = hass.states.get(row['last_dispensed'])
        if online is None or online.state != 'on' or button is None or button.state == 'unavailable':
            raise Blocked('Feeder offline or command unavailable.')
        if daily is None or last is None or daily.attributes.get('unit_of_measurement') != 'g':
            raise Blocked('Missing hardware gram report.')
        try:
            total = float(daily.state)
            reported = timestamp(daily.attributes.get('reported_at'))
            last_time = timestamp(last.state)
        except (ValueError, TypeError) as error:
            raise Blocked('Invalid device report.') from error
        day = dt_util.now().date().isoformat()
        if not math.isfinite(total) or total < 0 or daily.attributes.get('local_date') != day:
            raise Blocked('Invalid daily amount or local date.')
        if not 0 <= now - reported <= row['max_report_age_seconds'] or last_time > now or last_time > reported:
            raise Blocked('Hardware report stale or timestamp invalid.')
        return day, total, last_time, now

    def publish(dog_id, status, reason='', request_id=None):
        row = dogs[dog_id]
        saved = ledger.state['dogs'].get(dog_id, {})
        prior = published.get(dog_id, {})
        active = saved.get('active')
        attrs = {
            'dog_id': dog_id, 'portion_grams': row['portion_grams'],
            'daily_limit_grams': row['daily_limit_grams'],
            'today_dispensed_grams': saved.get('observed'),
            'remaining_grams': max(0, row['daily_limit_grams'] - saved.get('charged', row['daily_limit_grams'])),
            'request_id': request_id or (active or {}).get('request_id') or saved.get('last_reported_request') or prior.get('request_id'),
            'reconciled_request_id': saved.get('reconciled_request'),
            'measurement_basis': (hass.states.get(row['daily_grams']).attributes.get('measurement_basis', 'reported') if hass.states.get(row['daily_grams']) else 'unknown'),
            'configuration_changed': ledger.configuration_changed,
            'reason': reason, 'checked_at': dt_util.utcnow().isoformat(),
        }
        published[dog_id] = attrs
        hass.states.async_set(f"sensor.dog_afternoon_{dog_id.replace('-', '_')}", status, attrs)

    async def refresh(_=None):
        async with lock:
            for dog_id, row in dogs.items():
                try:
                    day, total, last, now = telemetry(row)
                    status = await hass.async_add_executor_job(ledger.report, dog_id, day, total, last, now, row['report_timeout_seconds'])
                    publish(dog_id, 'blocked' if ledger.configuration_changed else status,
                            'Administrator must acknowledge changed server configuration.' if ledger.configuration_changed else '')
                except Exception as error:
                    publish(dog_id, 'blocked', str(error))

    async def request(call: ServiceCall):
        dog_id, request_id = call.data['dog_id'], call.data['request_id']
        if dog_id not in dogs:
            raise HomeAssistantError('Unknown dog.')
        row = dogs[dog_id]
        user = await hass.auth.async_get_user(call.context.user_id) if call.context.user_id else None
        if user is None or not user.is_active or not user.permissions.check_entity(row['feeder_button'], POLICY_CONTROL):
            raise HomeAssistantError('Authenticated feeder control permission required.')
        async with lock:
            try:
                day, total, last, now = telemetry(row)
                await hass.async_add_executor_job(ledger.reserve, dog_id, request_id, day, total, last, now,
                                                 row['portion_grams'], row['daily_limit_grams'], row['cooldown_seconds'])
            except Exception as error:
                # Reject the caller without overwriting another family's active
                # request identity or outcome in the shared entity.
                active = ledger.state['dogs'].get(dog_id, {}).get('active')
                if not active:
                    publish(dog_id, 'blocked', str(error), request_id)
                raise HomeAssistantError(str(error)) from error
            publish(dog_id, 'sent', request_id=request_id)
            try:
                # The one permitted concrete adapter: HA button.press, e.g.
                # Whisker Feeder-Robot's Give snack button. No user service data.
                await hass.services.async_call('button', 'press', {'entity_id': row['feeder_button']},
                                               blocking=True, context=call.context)
            except Exception as error:
                await hass.async_add_executor_job(ledger.unknown, dog_id)
                publish(dog_id, 'unknown', 'Command outcome uncertain; no automatic retry.', request_id)
                raise HomeAssistantError('Outcome unknown; administrator reconciliation required.') from error

    async def administrator(call):
        user = await hass.auth.async_get_user(call.context.user_id) if call.context.user_id else None
        if user is None or not user.is_active or not user.is_admin:
            raise HomeAssistantError('An authenticated administrator is required.')

    async def reconcile(call):
        await administrator(call)
        dog_id = call.data['dog_id']
        if dog_id not in dogs:
            raise HomeAssistantError('Unknown configured dog.')
        async with lock:
            try:
                # Record current telemetry first, but an ambiguous prior-day
                # request must be settled before the normal day rollover.
                day, total, last, now = telemetry(dogs[dog_id])
                saved = ledger.state['dogs'].get(dog_id, {})
                if saved.get('day') == day:
                    await hass.async_add_executor_job(ledger.observe, dog_id, day, total)
                await hass.async_add_executor_job(ledger.reconcile, dog_id, call.data['request_id'], call.data['note'])
                await hass.async_add_executor_job(ledger.observe, dog_id, day, total)
                publish(dog_id, 'blocked' if ledger.configuration_changed else 'ready', 'Administrator reconciled; reservation was retained.')
            except Exception as error:
                raise HomeAssistantError(str(error)) from error

    async def accept_configuration(call):
        await administrator(call)
        async with lock:
            try:
                await hass.async_add_executor_job(ledger.accept_configuration)
            except Exception as error:
                raise HomeAssistantError(str(error)) from error
        await refresh()

    hass.services.async_register(DOMAIN, 'reconcile', reconcile, schema=vol.Schema({
        vol.Required('dog_id'): str, vol.Required('request_id'): str,
        vol.Required('note'): vol.All(str, vol.Length(min=10, max=500)),
    }))
    hass.services.async_register(DOMAIN, 'accept_configuration', accept_configuration, schema=vol.Schema({}))
    hass.services.async_register(DOMAIN, 'request_meal', request, schema=REQUEST)
    hass.data[DOMAIN] = {'ledger': ledger, 'unsubscribe': async_track_time_interval(hass, refresh, timedelta(seconds=10))}
    await refresh()
    return True
