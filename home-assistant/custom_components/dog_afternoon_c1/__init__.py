"""Optional telemetry-only Aqara C1 adapter, configured in YAML."""
import asyncio
from datetime import timedelta
import json
import logging
import time

import voluptuous as vol
from homeassistant.components import mqtt
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_interval

from .converter import Converter

DOMAIN = 'dog_afternoon_c1'
_LOGGER = logging.getLogger(__name__)
_TOPIC = vol.All(cv.string, vol.Match(r'^[a-zA-Z0-9_/-]+$'))
CONFIG_SCHEMA = vol.Schema({vol.Required(DOMAIN): vol.Schema({
    vol.Required('state_topic'): _TOPIC,
    vol.Required('device_availability_topic'): _TOPIC,
    vol.Required('bridge_availability_topic'): _TOPIC,
    # Deliberately disallow command, raw state and arbitrary output topics.
    vol.Required('output_topic'): vol.All(cv.string, vol.Match(r'^household/[a-zA-Z0-9_-]+/qualified_report$')),
    vol.Required('calibration_confirmed'): vol.All(cv.boolean, vol.In([True])),
    vol.Required('serving_size'): vol.All(cv.positive_int, vol.Range(min=1, max=10)),
    vol.Required('portion_weight'): vol.All(cv.positive_int, vol.Range(min=1, max=20)),
    vol.Optional('max_age_seconds', default=28800): vol.All(cv.positive_int, vol.Range(min=30, max=86400)),
})}, extra=vol.ALLOW_EXTRA)


async def async_setup(hass, config):
    cfg = config[DOMAIN]
    inputs = [cfg[k] for k in ('state_topic', 'device_availability_topic', 'bridge_availability_topic')]
    if len(set(inputs)) != 3 or cfg['output_topic'] in inputs:
        _LOGGER.error('C1 telemetry topics must be distinct')
        return False
    converter = Converter(timezone=hass.config.time_zone, serving_size=cfg['serving_size'],
                          portion_weight=cfg['portion_weight'], max_age=cfg['max_age_seconds'], now=time.time())
    lock = asyncio.Lock()
    unsubs = []

    async def publish(result):
        if result is not None and mqtt.is_connected(hass):
            # Only normalized telemetry, never a /set, /get or feed command.
            await mqtt.async_publish(hass, cfg['output_topic'], json.dumps(result), qos=0, retain=False)

    async def process(kind, message=None):
        async with lock:
            now = time.time()
            if kind == 'tick':
                result = converter.tick(now)
            elif kind == 'connection':
                result = converter.disconnected(now)
            else:
                try:
                    payload = json.loads(message.payload)
                except (ValueError, TypeError):
                    payload = None
                if kind == 'state':
                    result = converter.ingest(payload, message.retain, now)
                else:
                    state = payload.get('state') if isinstance(payload, dict) else None
                    result = converter.availability(kind, state, message.retain, now)
            await publish(result)

    for kind, key in [('state', 'state_topic'), ('device', 'device_availability_topic'), ('bridge', 'bridge_availability_topic')]:
        async def receive(message, kind=kind):
            await process(kind, message)
        unsubs.append(await mqtt.async_subscribe(hass, cfg[key], receive, qos=0))

    @callback
    def connection_changed(connected):
        # Reset on both edges; after reconnect publish unavailable and await
        # new live availability + device reports. No restored positive state.
        hass.async_create_task(process('connection'))

    unsubs.append(mqtt.async_subscribe_connection_status(hass, connection_changed))
    async def tick_callback(_now):
        await process('tick')
    unsubs.append(async_track_time_interval(hass, tick_callback, timedelta(seconds=5)))

    async def stop(_event):
        for unsub in unsubs:
            unsub()
        async with lock:
            await publish(converter.disconnected(time.time()))

    hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, stop)
    hass.data[DOMAIN] = converter
    await publish(converter.unavailable('startup_needs_live_reports'))
    return True
