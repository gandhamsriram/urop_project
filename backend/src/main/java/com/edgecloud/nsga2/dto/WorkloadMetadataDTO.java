package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class WorkloadMetadataDTO {
    private long taskCount;
    private long workloadVersion;
    private long edgeCount;
    private long cloudCount;
    private long serverCount;
    private long serverVersion;
    private long lastUpdated;
}
