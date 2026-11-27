package com.edgecloud.nsga2.controller;

import com.edgecloud.nsga2.dto.ConnectedDeviceDTO;
import com.edgecloud.nsga2.dto.DeviceRegistrationRequest;
import com.edgecloud.nsga2.service.DeviceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * REST API for real mobile device management.
 *
 * All endpoints are under /api/devices.
 * The original GET /api/devices is preserved and now returns richer data.
 */
@RestController
@RequestMapping("/api/devices")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")   // Allow smartphone browsers on the same LAN
public class DeviceController {

    private final DeviceService deviceService;

    // ------------------------------------------------------------------
    // Original endpoint — preserved, now returns ConnectedDeviceDTO list
    // ------------------------------------------------------------------

    /**
     * GET /api/devices
     * Returns all known devices with liveness-corrected status.
     * Dashboard polls this.
     */
    @GetMapping
    public ResponseEntity<List<ConnectedDeviceDTO>> getAllDevices() {
        return ResponseEntity.ok(deviceService.getAllDevices());
    }

    /**
     * GET /api/devices/connected
     * Returns only devices with an active heartbeat (last 60 s).
     */
    @GetMapping("/connected")
    public ResponseEntity<List<ConnectedDeviceDTO>> getConnectedDevices() {
        return ResponseEntity.ok(deviceService.getConnectedDevices());
    }

    // ------------------------------------------------------------------
    // Registration lifecycle
    // ------------------------------------------------------------------

    /**
     * POST /api/devices/register
     * Body: { deviceId, deviceName, deviceModel }
     *
     * Creates a new device entry OR refreshes an existing one.
     * Returns the saved ConnectedDeviceDTO.
     * This is the ONLY way a device is marked "connected".
     */
    @PostMapping("/register")
    public ResponseEntity<?> registerDevice(@RequestBody DeviceRegistrationRequest req) {
        try {
            ConnectedDeviceDTO dto = deviceService.registerOrRefresh(req);
            return ResponseEntity.ok(dto);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * POST /api/devices/{deviceId}/heartbeat
     * Lightweight keep-alive sent every 30 s by the mobile page.
     * Keeps the device in "connected" state.
     */
    @PostMapping("/{deviceId}/heartbeat")
    public ResponseEntity<?> heartbeat(@PathVariable String deviceId) {
        try {
            return ResponseEntity.ok(deviceService.heartbeat(deviceId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * POST /api/devices/{deviceId}/disconnect
     * Called when the user closes the mobile page or taps "Disconnect".
     */
    @PostMapping("/{deviceId}/disconnect")
    public ResponseEntity<?> disconnect(@PathVariable String deviceId) {
        try {
            return ResponseEntity.ok(deviceService.disconnect(deviceId));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * GET /api/devices/{deviceId}
     * Status check for a single device.
     */
    @GetMapping("/{deviceId}")
    public ResponseEntity<?> getDevice(@PathVariable String deviceId) {
        return deviceService.getDeviceById(deviceId)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
