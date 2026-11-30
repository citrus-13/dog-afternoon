"""Fail-closed C1 telemetry qualification. Pure Python; never issues commands."""
from datetime import datetime
import math
from zoneinfo import ZoneInfo


class Converter:
    def __init__(self, *, timezone, serving_size=2, portion_weight=10, max_age=28800, now):
        self.zone = ZoneInfo(timezone)
        if type(serving_size) is not int or not 1 <= serving_size <= 10:
            raise ValueError('Invalid serving size')
        if type(portion_weight) is not int or not 1 <= portion_weight <= 20:
            raise ValueError('Invalid portion weight')
        if type(max_age) is not int or not 30 <= max_age <= 86400:
            raise ValueError('Invalid freshness interval')
        self.expected = dict(serving_size=serving_size, portion_weight=portion_weight, error=False)
        self.max_age = max_age
        self.online = {'bridge': False, 'device': False}
        self.high_water = float('-inf')
        self.reset(now, 'startup')

    def reset(self, now, reason, clear_config=True):
        self.since = now
        if clear_config:
            self.fields = {}
        self.baseline = None
        self.last_dispensed = None
        self.rollover_last_dispensed = None
        self.rollover_valid_until = None
        self.reason = reason
        return self.unavailable(reason)

    @staticmethod
    def unavailable(reason):
        return dict(report_kind='unavailable', feeder_online=False,
                    configuration_verified=False, error=True, reason=reason)

    def disconnected(self, now):
        self.online = {'bridge': False, 'device': False}
        return self.reset(now, 'mqtt_disconnected')

    def availability(self, which, state, retained, now):
        # Retained online is only a hint; post-start, nonretained raw reports and
        # a baseline/delta are still required before any qualified publication.
        if which not in self.online:
            raise ValueError('Unknown availability channel')
        if state != 'online':
            self.online[which] = False
            return self.reset(now, f'{which}_not_live')
        if not self.online[which]:
            self.online[which] = True
            return self.reset(now, f'{which}_connected_need_baseline')
        return None

    def tick(self, now):
        if self.rollover_valid_until is not None and (now > self.rollover_valid_until or self.local_day(now) != self.local_day(self.since)):
            self.rollover_last_dispensed = None
            self.rollover_valid_until = None
        if self.baseline and self.baseline['day'] != self.local_day(now):
            last = self.last_dispensed if 0 <= now - self.baseline['at'] <= self.max_age else None
            until = self.baseline['at'] + self.max_age
            result = self.reset(now, 'new_local_day', clear_config=False)
            self.rollover_last_dispensed = last
            self.rollover_valid_until = until if last is not None else None
            return result
        if self.baseline and (now - self.baseline['at'] > self.max_age or self.baseline['at'] > now + 2):
            return self.reset(now, 'counter_stale', clear_config=False)
        return None

    def local_day(self, at):
        return datetime.fromtimestamp(at, self.zone).date().isoformat()

    def iso(self, at):
        return datetime.fromtimestamp(at, self.zone).isoformat()

    def ingest(self, data, retained, now):
        expired = self.tick(now)
        if not isinstance(data, dict) or retained:
            return self.reset(now, 'retained_or_invalid_payload')
        # Revocation is immediate even if the accompanying timestamp is invalid.
        for key, wanted in self.expected.items():
            if key in data and (type(data[key]) is not type(wanted) or data[key] != wanted):
                return self.reset(now, f'{key}_mismatch')
        if not all(self.online.values()):
            return self.reset(now, 'availability_unconfirmed')
        try:
            stamp = data['last_seen']
            if not isinstance(stamp, str):
                raise ValueError('ISO timestamp required')
            parsed = datetime.fromisoformat(stamp.replace('Z', '+00:00'))
            if parsed.tzinfo is None:
                raise ValueError('Timezone offset required')
            at = parsed.timestamp()
            if at < self.since or at > now + 2 or now - at > self.max_age:
                raise ValueError('Old or future timestamp')
            if self.local_day(at) != self.local_day(now):
                raise ValueError('Different local day')
        except (KeyError, ValueError, TypeError, OverflowError):
            return self.reset(now, 'invalid_last_seen')
        if at <= self.high_water:
            # Do not advance/refresh any proof on repeated or reordered packets.
            return self.reset(now, 'replayed_or_reordered')
        self.high_water = at
        for key in self.expected:
            if key in data:
                self.fields[key] = (data[key], at)
        if len(self.fields) != len(self.expected):
            return expired or self.unavailable('configuration_unconfirmed')
        if 'weight_per_day' not in data:
            return expired
        total = data['weight_per_day']
        if type(total) not in (int, float) or not math.isfinite(total) or not 0 <= total <= 20_000:
            return self.reset(now, 'invalid_counter')
        prior = self.baseline
        current = dict(total=total, at=at, day=self.local_day(at))
        if prior is None:
            self.baseline = current
            # A real observed zero at rollover, on the same continuous healthy
            # connection, can carry yesterday's proven dispense timestamp.
            # Never invent a morning dispense or infer zero from midnight alone.
            if total == 0 and self.rollover_last_dispensed is not None:
                self.last_dispensed = self.rollover_last_dispensed
                self.rollover_last_dispensed = None
                self.rollover_valid_until = None
            else:
                self.rollover_last_dispensed = None
                self.rollover_valid_until = None
                return self.unavailable('fresh_baseline_waiting_for_positive_delta')
        elif total < prior['total']:
            return self.reset(now, 'counter_decreased')
        self.baseline = current
        if prior is not None and total > prior['total']:
            self.last_dispensed = at
        if self.last_dispensed is None:
            return self.unavailable('waiting_for_positive_delta')
        return dict(report_kind='device_report', daily_grams=total,
                    measurement_basis='portion_estimate', local_date=current['day'],
                    reported_at=self.iso(at), last_dispensed=self.iso(self.last_dispensed),
                    feeder_online=True, configuration_verified=True, error=False,
                    serving_size=self.expected['serving_size'], portion_weight=self.expected['portion_weight'])
