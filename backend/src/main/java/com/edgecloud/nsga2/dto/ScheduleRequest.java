package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleRequest {
    private String algorithm = "NSGA_II"; // "NSGA_II", "ENHANCED_NSGA2", "RANDOM", "ROUND_ROBIN", "WEIGHTED_SUM"
    private int popSize = 100;
    private int generations = 150;
    private double crossoverRate = 0.85;
    private double mutationRate = 0.05;
    private double weightLatency = 0.4;
    private double weightEnergy = 0.3;
    private double weightCost = 0.3;
    private Long seed = 42L;
    // --- CA-NSGA-II enhanced settings (ignored by other algorithms) ---
    private double reuseFraction = 0.3;
    private boolean adaptiveMutationEnabled = true;
    private double minMutationRate = 0.01;
    private double maxMutationRate = 0.2;
    private double mildThreshold = 0.1;
    private double severeThreshold = 0.35;
    // --- Dynamic scenario: "STATIC", "WORKLOAD_SURGE", "EDGE_FAILURE", "CAPACITY_CHANGE" ---
    private String scenario = "STATIC";
    private java.util.List<String> failedServerIds;
    private int workloadSurgeCount = 20;
    private double capacityScaleFactor = 0.5;
}
