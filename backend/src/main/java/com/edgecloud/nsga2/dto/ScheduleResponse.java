package com.edgecloud.nsga2.dto;

import com.edgecloud.nsga2.model.AllocationResult;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
public class ScheduleResponse {
    private String algorithm;
    private List<AllocationResult> results;
    private long executionTimeMs;
    private double totalLatency;
    private double totalEnergy;
    private double totalCost;
    private double averageUtilization;
    private List<ChromosomeDTO> paretoFront;
    // --- CA-NSGA-II diagnostics (null for other algorithms) ---
    private String changeSeverity;
    private String changeDescription;
    private int reusedCount;
    private int repairedCount;
    private int unrepairedCount;
    private int migrations;
    private int infeasibleCount;
    private int deadlineViolations;
    private double loadImbalance;
    private double diversityScore;
    private double mutationRateUsed;
    private long workloadVersion;
    private long serverVersion;
    private int taskCount;
    private int serverCount;

    public ScheduleResponse(String algorithm, List<AllocationResult> results, long executionTimeMs,
                            double totalLatency, double totalEnergy, double totalCost,
                            double averageUtilization, List<ChromosomeDTO> paretoFront) {
        this.algorithm = algorithm;
        this.results = results;
        this.executionTimeMs = executionTimeMs;
        this.totalLatency = totalLatency;
        this.totalEnergy = totalEnergy;
        this.totalCost = totalCost;
        this.averageUtilization = averageUtilization;
        this.paretoFront = paretoFront;
    }
}
