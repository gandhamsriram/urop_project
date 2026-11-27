package com.edgecloud.nsga2.service;

import com.edgecloud.nsga2.dto.ConnectedDeviceDTO;
import com.edgecloud.nsga2.dto.DeviceRegistrationRequest;
import com.edgecloud.nsga2.model.ConnectedDevice;
import com.edgecloud.nsga2.repository.ConnectedDeviceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Manages the lifecycle of real mobile devices that have explicitly registered.
 *
 * A device is CONNECTED  → it registered and sent a heartbeat in the last 60 s.
 * A device is IDLE       → last heartbeat was 60–300 s ago.
 * A device is DISCONNECTED → last heartbeat was > 300 s ago (or it called /disconnect).
 *
 * This service does NOT rely on phone-sourced tasks in the Task collection;
 * it uses the dedicated ConnectedDevice collection.
 */
@Service
@RequiredArgsConstructor
public class DeviceService {

    private static final long CONNECTED_WINDOW_MS  = 60_000L;   // 60 s
    private static final long IDLE_WINDOW_MS        = 300_000L;  // 5 min

    private final ConnectedDeviceRepository deviceRepository;

    // -------------------------------------------------------------------------
    // Registration / heartbeat
    // -------------------------------------------------------------------------

    /**
     * Register a new device or refresh an existing one.
     * Returns the saved entity as a DTO.
     */
    public ConnectedDeviceDTO registerOrRefresh(DeviceRegistrationRequest req) {
        if (req.getDeviceId() == null || req.getDeviceId().isBlank()) {
            throw new IllegalArgumentException("deviceId is required");
        }

        long now = System.currentTimeMillis();
        Optional<ConnectedDevice> existing = deviceRepository.findByDeviceId(req.getDeviceId());
        ConnectedDevice device;

        if (existing.isPresent()) {
            device = existing.get();
            // Update mutable fields
            if (req.getDeviceName() != null && !req.getDeviceName().isBlank()) {
                device.setDeviceName(req.getDeviceName());
            }
            if (req.getDeviceModel() != null && !req.getDeviceModel().isBlank()) {
                device.setDeviceModel(req.getDeviceModel());
            }
        } else {
            device = new ConnectedDevice();
            device.setDeviceId(req.getDeviceId());
            device.setDeviceName(req.getDeviceName() != null ? req.getDeviceName() : req.getDeviceId());
            device.setDeviceModel(req.getDeviceModel() != null ? req.getDeviceModel() : "Unknown");
            device.setRegisteredAt(now);
            device.setTaskCount(0L);
        }

        device.setStatus("connected");
        device.setLastSeenTimestamp(now);
        device = deviceRepository.save(device);
        return toDTO(device);
    }

    /**
     * Heartbeat: just refresh the lastSeenTimestamp and status.
     */
    public ConnectedDeviceDTO heartbeat(String deviceId) {
        ConnectedDevice device = deviceRepository.findByDeviceId(deviceId)
                .orElseThrow(() -> new IllegalArgumentException("Device not found: " + deviceId));
        device.setStatus("connected");
        device.setLastSeenTimestamp(System.currentTimeMillis());
        return toDTO(deviceRepository.save(device));
    }

    /**
     * Mark a device as disconnected.
     */
    public ConnectedDeviceDTO disconnect(String deviceId) {
        ConnectedDevice device = deviceRepository.findByDeviceId(deviceId)
                .orElseThrow(() -> new IllegalArgumentException("Device not found: " + deviceId));
        device.setStatus("disconnected");
        device.setLastSeenTimestamp(System.currentTimeMillis());
        return toDTO(deviceRepository.save(device));
    }

    // -------------------------------------------------------------------------
    // Task counting (called from TaskService after a live-capture save)
    // -------------------------------------------------------------------------

    public void incrementTaskCount(String deviceId) {
        deviceRepository.findByDeviceId(deviceId).ifPresent(d -> {
            d.setTaskCount(d.getTaskCount() + 1);
            d.setLastSeenTimestamp(System.currentTimeMillis());
            deviceRepository.save(d);
        });
    }

    // -------------------------------------------------------------------------
    // Queries
    // -------------------------------------------------------------------------

    /**
     * Returns all devices, applying staleness-based status correction on-the-fly
     * (without writing back to Mongo — avoids unnecessary writes on every poll).
     */
    public List<ConnectedDeviceDTO> getAllDevices() {
        long now = System.currentTimeMillis();
        return deviceRepository.findAll().stream()
                .map(d -> applyLivenessStatus(d, now))
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    /**
     * Returns only currently-connected devices (heartbeat within 60 s).
     */
    public List<ConnectedDeviceDTO> getConnectedDevices() {
        long cutoff = System.currentTimeMillis() - CONNECTED_WINDOW_MS;
        return deviceRepository.findByLastSeenTimestampGreaterThan(cutoff).stream()
                .filter(d -> !"disconnected".equals(d.getStatus()))
                .map(this::toDTO)
                .collect(Collectors.toList());
    }

    public Optional<ConnectedDeviceDTO> getDeviceById(String deviceId) {
        return deviceRepository.findByDeviceId(deviceId)
                .map(d -> applyLivenessStatus(d, System.currentTimeMillis()))
                .map(this::toDTO);
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    /** Derives the correct status based on last-seen without persisting. */
    private ConnectedDevice applyLivenessStatus(ConnectedDevice d, long now) {
        if ("disconnected".equals(d.getStatus())) return d;
        long age = now - d.getLastSeenTimestamp();
        if (age > IDLE_WINDOW_MS) {
            d.setStatus("disconnected");
        } else if (age > CONNECTED_WINDOW_MS) {
            d.setStatus("idle");
        } else {
            d.setStatus("connected");
        }
        return d;
    }

    private ConnectedDeviceDTO toDTO(ConnectedDevice d) {
        return new ConnectedDeviceDTO(
                d.getDeviceId(),
                d.getDeviceName(),
                d.getDeviceModel(),
                d.getStatus(),
                d.getLastSeenTimestamp(),
                d.getRegisteredAt(),
                d.getTaskCount()
        );
    }
}
