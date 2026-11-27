package com.edgecloud.nsga2.nsga2.enhanced;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Describes a single detected environment change between two optimization runs.
 * magnitude is a relative change ratio in [0, +inf), e.g. 0.25 = 25% change.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class EnvironmentChange {
    private String changeType; // WORKLOAD_INCREASE, NODE_FAILURE, CAPACITY_CHANGE, BANDWIDTH_CHANGE, NONE
    private double magnitude;
    private ChangeSeverity severity;
    private String description;
}
