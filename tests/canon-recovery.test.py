"""Run with python -B tests/canon-recovery.test.py; no camera is used."""
import importlib.util
import pathlib
import sys
import unittest
from ctypes import c_void_p

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("canon_service", pathlib.Path(__file__).parents[1] / "python" / "canon_service.py")
canon = importlib.util.module_from_spec(spec)
spec.loader.exec_module(canon)


class FakeSdk:
    def __init__(self, probe_error):
        self.probe_error = probe_error
        self.opened = 0
        self.closed = 0

    def EdsGetPropertyData(self, *args):
        return self.probe_error

    def EdsGetCameraList(self, output):
        output._obj.value = 10
        return 0

    def EdsGetChildCount(self, _camera_list, output):
        output._obj.value = 1
        return 0

    def EdsGetChildAtIndex(self, _camera_list, _index, output):
        output._obj.value = 11
        return 0

    def EdsOpenSession(self, *_args):
        self.opened += 1
        return 0

    def EdsCloseSession(self, *_args):
        self.closed += 1
        return 0

    def __getattr__(self, _name):
        return lambda *_args: 0


class CanonRecoveryTests(unittest.TestCase):
    def camera(self, sdk):
        camera = canon.Camera(sdk)
        camera.ready = True
        camera.initialized = True
        camera.camera = c_void_p(1)
        camera.camera_list = c_void_p(2)
        camera.model = "Old Canon"
        camera._enable_live_view = lambda: None
        camera._install_handlers = lambda: None
        camera._product_name = lambda: "Reconnected Canon"
        return camera

    def test_reconnect_replaces_stale_camera_handle(self):
        sdk = FakeSdk(0x000000C1)
        camera = self.camera(sdk)
        self.assertEqual(camera.connect(), "Reconnected Canon")
        self.assertEqual(sdk.closed, 1)
        self.assertEqual(sdk.opened, 1)
        self.assertEqual(camera.camera.value, 11)
        self.assertTrue(camera.ready)

    def test_busy_camera_keeps_its_existing_connection(self):
        sdk = FakeSdk(canon.EDS_ERR_DEVICE_BUSY)
        camera = self.camera(sdk)
        self.assertEqual(camera.connect(), "Old Canon")
        self.assertEqual(sdk.closed, 0)
        self.assertEqual(sdk.opened, 0)

    def test_live_frames_do_not_probe_camera_properties(self):
        sdk = FakeSdk(0)
        camera = self.camera(sdk)
        camera.connect = lambda: self.fail("Live frame must reuse the open session")
        sdk.EdsGetPropertyData = lambda *_args: self.fail("Unexpected per-frame USB property read")
        sdk.EdsDownloadEvfImage = lambda *_args: canon.EDS_ERR_OBJECT_NOTREADY
        for _ in range(24):
            self.assertEqual(camera.live_view_frame(), b"")

    def test_live_frame_disconnect_is_reported_for_recovery(self):
        sdk = FakeSdk(0)
        camera = self.camera(sdk)
        sdk.EdsDownloadEvfImage = lambda *_args: 0x000000C1
        with self.assertRaisesRegex(RuntimeError, "0x000000c1"):
            camera.live_view_frame()

    def test_failed_focus_is_released_and_flags_reset_even_if_release_fails(self):
        sdk = FakeSdk(0)
        camera = self.camera(sdk)
        camera.focus_attempted = True
        sdk.EdsSendCommand = lambda *_args: 0x000000C1
        with self.assertRaises(RuntimeError):
            camera.release_focus()
        self.assertFalse(camera.focus_attempted)
        self.assertFalse(camera.focus_prepared)


if __name__ == "__main__":
    unittest.main()
