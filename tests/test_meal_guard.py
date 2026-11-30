import importlib.util
import tempfile
import unittest
from pathlib import Path
p = Path(__file__).resolve().parents[1] / 'home-assistant/custom_components/dog_afternoon/guard.py'
spec = importlib.util.spec_from_file_location('guard', p)
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
class GuardTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.path = str(Path(self.tmp.name)/'guard.db'); self.g = m.Ledger(self.path, {'fixed': 20})
    def tearDown(self): self.g.db.close(); self.tmp.cleanup()
    def reserve(self, req='r1', now=10000, total=10, cap=100): self.g.reserve('buddy', req, '2026-11-30', total, 9000, now, 20, cap, 300)
    def test_pending_duplicate_and_concurrent_new_id_blocked(self):
        self.reserve()
        for req in ['r1', 'r2']:
            with self.assertRaises(m.Blocked): self.reserve(req)
        self.assertEqual(self.g.state['dogs']['buddy']['charged'],30)
    def test_report_requires_both_and_does_not_double_count(self):
        self.reserve()
        self.assertEqual(self.g.report('buddy','2026-11-30',30,9000,10010,120),'sent')
        self.assertEqual(self.g.report('buddy','2026-11-30',30,10001,10011,120),'reported')
        self.assertEqual(self.g.state['dogs']['buddy']['charged'],30)
        with self.assertRaises(m.Blocked): self.reserve('r2',10020,30)
        self.reserve('r2',10301,30)
        self.assertEqual(self.g.state['dogs']['buddy']['charged'],50)
    def test_cap_counts_reserved_and_external_dispenses(self):
        self.reserve(cap=30)
        self.g.report('buddy','2026-11-30',40,10001,10011,120)
        with self.assertRaises(m.Blocked): self.reserve('r2',10400,40,50)
        self.assertEqual(self.g.state['dogs']['buddy']['charged'],40)
    def test_restart_never_retries_or_auto_unlocks(self):
        self.reserve(); self.g.db.close(); self.g=m.Ledger(self.path,{'fixed':20})
        self.assertEqual(self.g.report('buddy','2026-11-30',30,10001,10011,120),'unknown')
        with self.assertRaises(m.Blocked): self.reserve('r2',10400,30)
    def test_timeout_delayed_telemetry_stays_unknown(self):
        self.reserve()
        self.assertEqual(self.g.report('buddy','2026-11-30',10,9000,10121,120),'unknown')
        self.assertEqual(self.g.report('buddy','2026-11-30',30,10001,10130,120),'unknown')
    def test_midnight_does_not_clear_active(self):
        self.reserve()
        with self.assertRaises(m.Blocked): self.g.observe('buddy','2026-12-01',0)
    def test_decrease_and_config_mutation_fail_closed(self):
        self.reserve()
        with self.assertRaises(m.Blocked): self.g.observe('buddy','2026-11-30',9)
        changed = m.Ledger(self.path,{'fixed':21})
        self.assertTrue(changed.configuration_changed)
        with self.assertRaises(m.Blocked): changed.reserve('buddy','new','2026-11-30',10,9000,11000,20,100,300)
        changed.db.close()
    def test_disk_reopen_preserves_idempotency(self):
        self.reserve(); self.g.report('buddy','2026-11-30',30,10001,10011,120)
        self.g.db.close(); self.g=m.Ledger(self.path,{'fixed':20})
        with self.assertRaises(m.Blocked): self.reserve('r1',10400,30)
    def test_reconciliation_preserves_charge_and_duplicate_ids(self):
        self.reserve(); self.g.unknown('buddy')
        self.g.reconcile('buddy','r1','Operator inspected feeder and confirmed no queued command.')
        self.assertEqual(self.g.state['dogs']['buddy']['charged'],30)
        with self.assertRaises(m.Blocked): self.reserve('r1',10400,10)
        self.reserve('r2',10400,10)
        self.assertEqual(self.g.state['dogs']['buddy']['charged'],50)
    def test_day_reset_only_when_resolved(self):
        self.reserve(); self.g.report('buddy','2026-11-30',30,10001,10011,120)
        self.assertEqual(self.g.observe('buddy','2026-12-01',0)['charged'],0)
if __name__=='__main__': unittest.main()
