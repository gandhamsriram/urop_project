package com.edgecloud.nsga2.nsga2.enhanced;

/**
 * Severity of a detected environment change.
 * Drives how much of the previous population is reused (warm-start)
 * and how strongly mutation is boosted (diversity-aware adaptation).
 */
public enum ChangeSeverity {
    NONE,
    MILD,
    MODERATE,
    SEVERE
}
