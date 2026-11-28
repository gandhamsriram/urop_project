package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ComparisonResponse {
    private List<AlgorithmMetricDTO> metrics;
    private long totalBenchmarkTimeMs;
    private int taskCount;
    private int serverCount;
    private long workloadVersion;
    private long serverVersion;

    public ComparisonResponse(List<AlgorithmMetricDTO> metrics, long totalBenchmarkTimeMs, int taskCount, int serverCount) {
        this.metrics = metrics;
        this.totalBenchmarkTimeMs = totalBenchmarkTimeMs;
        this.taskCount = taskCount;
        this.serverCount = serverCount;
    }
}
