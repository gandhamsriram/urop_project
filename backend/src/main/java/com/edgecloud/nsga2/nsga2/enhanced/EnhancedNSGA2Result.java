package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.nsga2.Chromosome;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Full result of a Change-Aware Enhanced NSGA-II run, including the Pareto
 * front, the recommended knee solution and warm-start / repair diagnostics.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class EnhancedNSGA2Result {
    private List<Chromosome> paretoFront;
    private Chromosome recommended;
    private ChangeSeverity changeSeverity;
    private List<EnvironmentChange> detectedChanges;
    private int reusedCount;
    private int repairedCount;
    private int unrepairedCount;
    private int migrations;
    private int infeasibleCount;
    private int deadlineViolations;
    private double loadImbalance;
    private double diversityScore;
    private double mutationRateUsed;
    private long executionTimeMs;
}
