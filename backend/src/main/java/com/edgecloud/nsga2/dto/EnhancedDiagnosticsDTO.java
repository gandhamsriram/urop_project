package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class EnhancedDiagnosticsDTO {
    private String changeSeverity;
    private List<String> detectedChanges;
    private int reusedCount;
    private int repairedCount;
    private int unrepairedCount;
    private int migrations;
    private int infeasibleCount;
    private int deadlineViolations;
    private double loadImbalance;
    private double diversityScore;
    private double mutationRateUsed;
    private long enhancedTimeMs;
    private long standardTimeMs;
}
