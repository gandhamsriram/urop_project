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
}
