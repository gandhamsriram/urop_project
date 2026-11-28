package com.edgecloud.nsga2.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Standard NSGA-II vs Change-Aware Enhanced NSGA-II comparison on the same
 * workload, resources, constraints and evaluation budget.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class StandardVsEnhancedResponse {
    private AlgorithmMetricDTO standard;
    private AlgorithmMetricDTO enhanced;
    private EnhancedDiagnosticsDTO diagnostics;
    private List<ChromosomeDTO> standardFront;
    private List<ChromosomeDTO> enhancedFront;
    private double standardHypervolume;
    private double enhancedHypervolume;
    private double standardIGD;
    private double enhancedIGD;
    private long totalBenchmarkTimeMs;
    private int taskCount;
    private int serverCount;
    private String scenario;
    private long workloadVersion;
    private long serverVersion;

    public StandardVsEnhancedResponse(AlgorithmMetricDTO standard, AlgorithmMetricDTO enhanced,
                                      EnhancedDiagnosticsDTO diagnostics, List<ChromosomeDTO> standardFront,
                                      List<ChromosomeDTO> enhancedFront, double standardHypervolume,
                                      double enhancedHypervolume, double standardIGD, double enhancedIGD,
                                      long totalBenchmarkTimeMs, int taskCount, int serverCount, String scenario) {
        this.standard = standard;
        this.enhanced = enhanced;
        this.diagnostics = diagnostics;
        this.standardFront = standardFront;
        this.enhancedFront = enhancedFront;
        this.standardHypervolume = standardHypervolume;
        this.enhancedHypervolume = enhancedHypervolume;
        this.standardIGD = standardIGD;
        this.enhancedIGD = enhancedIGD;
        this.totalBenchmarkTimeMs = totalBenchmarkTimeMs;
        this.taskCount = taskCount;
        this.serverCount = serverCount;
        this.scenario = scenario;
    }
}
