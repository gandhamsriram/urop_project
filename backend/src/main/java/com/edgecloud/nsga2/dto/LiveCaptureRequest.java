package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LiveCaptureRequest {
    private String deviceId;
    private String sensor;      // "accelerometer", "camera", "gps", "gyroscope"
    private String timestamp;
    private long sizeBytes;
    private Double latitude;
    private Double longitude;
    private Double accuracy;
}
