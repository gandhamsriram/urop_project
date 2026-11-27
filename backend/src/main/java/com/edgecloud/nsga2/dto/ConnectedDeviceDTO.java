package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Extended device info returned to the dashboard.
 * Extends the original DeviceInfoDTO fields while adding new ones
 * so the existing client.js getDevices() call gets richer data automatically.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ConnectedDeviceDTO {
    private String deviceId;
    private String deviceName;
    private String deviceModel;
    private String status;
    private long lastSeenTimestamp;
    private long registeredAt;
    private long taskCount;
}
