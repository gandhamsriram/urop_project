package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Request body sent by the mobile page when registering or heartbeating.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DeviceRegistrationRequest {
    private String deviceId;
    private String deviceName;
    private String deviceModel;
}
