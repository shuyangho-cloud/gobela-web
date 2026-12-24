import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import worker


class WorkerTests(unittest.TestCase):
    def test_dependency_order_and_blocked_item(self):
        tasks={t["key"]:t for t in worker.load(Path(__file__).with_name("tasks.json"))}
        first=worker.select(tasks,{})
        self.assertEqual(first["key"],"preview-boundary-evidence")
        outcomes={first["key"]:{"status":"completed"}}
        second=worker.select(tasks,outcomes)
        self.assertEqual(second["key"],"paired-recovery-evidence")
        outcomes[second["key"]]={"status":"completed"}
        self.assertIn("blocked",worker.select(tasks,outcomes))

    def test_exclusive_lock_and_atomic_control(self):
        with TemporaryDirectory() as temp:
            root=Path(temp)
            with worker.lock(root):
                self.assertIsNone(worker.lock(root))
            with worker.lock(root):
                worker.pause(root,"test")
            self.assertEqual(worker.load(root/"control.json")["mode"],"paused")

    def test_master_detects_missing_ids_and_status_difference(self):
        with TemporaryDirectory() as temp:
            root=Path(temp)
            board=root/worker.BOARD
            board.parent.mkdir(parents=True)
            board.write_text("\n".join(f"| {i:03d} | item | {'VERIFIED' if i==1 else 'READY'} |" for i in range(1,117)))
            remote="\n".join(f"- [{'x' if i==2 else ' '}] {i:03d} — item" for i in range(1,117))
            _,summary=worker.master_status(root,remote)
            self.assertEqual(summary["local_only"],["001"])
            self.assertEqual(summary["issue_only"],["002"])
            with self.assertRaises(worker.Blocked):
                worker.master_status(root,remote.split("\n",1)[1])

    def test_delivery_retry_reuses_receipt_without_post(self):
        with patch("worker.issue_api",return_value=[[{"body":"<!-- whatif-local:test:123 -->","html_url":"https://github.com/example/repo/issues/4#issuecomment-1"}]]) as call:
            url=worker.deliver(Path("."),{},{"key":"test"},{"run":"123"})
        self.assertTrue(url.endswith("issuecomment-1"))
        self.assertEqual(call.call_count,1)

    def test_journal_always_has_timestamp(self):
        with TemporaryDirectory() as temp:
            root=Path(temp)
            worker.record(root,"selected",task="test")
            data=json.loads((root/"events.jsonl").read_text())
            self.assertEqual(data["event"],"selected")
            self.assertIn("time",data)


if __name__=="__main__":
    unittest.main()
