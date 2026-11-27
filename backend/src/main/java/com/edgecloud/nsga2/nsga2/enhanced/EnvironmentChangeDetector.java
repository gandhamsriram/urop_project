package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.nsga2.ServerWrapper;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Detects changes in workload, node availability, resource capacity and
 * bandwidth between a previously stored snapshot and the current environment.
 *
 * <p>Each change dimension produces a relative magnitude in [0, +inf).
 * The overall severity is the maximum over all dimensions, classified with
 * configurable thresholds:
 * <ul>
 *   <li>magnitude &lt; mildThreshold  -&gt; MILD</li>
 *   <li>magnitude &lt; severeThreshold -&gt; MODERATE</li>
 *   <li>otherwise -&gt; SEVERE</li>
 * </ul>
 */
@Component
public class EnvironmentChangeDetector {

    public List<EnvironmentChange> detect(
            int previousTaskCount,
            int currentTaskCount,
            List<ServerWrapper> previousServers,
            List<ServerWrapper> currentServers,
            int failedServerCount,
            double mildThreshold,
            double severeThreshold) {

        List<EnvironmentChange> changes = new ArrayList<>();

        // 1. Workload change
        double workloadMagnitude = previousTaskCount <= 0 ? 0.0
                : Math.abs(currentTaskCount - previousTaskCount) / (double) previousTaskCount;
        if (currentTaskCount != previousTaskCount) {
            changes.add(new EnvironmentChange(
                    "WORKLOAD_INCREASE",
                    workloadMagnitude,
                    classify(workloadMagnitude, mildThreshold, severeThreshold),
                    "Task count changed from " + previousTaskCount + " to " + currentTaskCount));
        }

        Map<String, ServerWrapper> prevById = previousServers == null ? Map.of()
                : previousServers.stream().collect(Collectors.toMap(
                        ServerWrapper::getId, Function.identity(), (a, b) -> a));
        Map<String, ServerWrapper> currById = currentServers == null ? Map.of()
                : currentServers.stream().collect(Collectors.toMap(
                        ServerWrapper::getId, Function.identity(), (a, b) -> a));

        // 2. Node availability change (removed/failed nodes)
        int prevCount = previousServers == null ? 0 : previousServers.size();
        int currCount = currentServers == null ? 0 : currentServers.size();
        long removedCount = prevById.keySet().stream().filter(id -> !currById.containsKey(id)).count();
        long affectedNodes = removedCount + Math.max(0, failedServerCount);
        if (affectedNodes > 0 && prevCount > 0) {
            double magnitude = Math.min(1.0, affectedNodes / (double) prevCount);
            changes.add(new EnvironmentChange(
                    "NODE_FAILURE",
                    magnitude,
                    classify(magnitude, mildThreshold, severeThreshold),
                    affectedNodes + " of " + prevCount + " servers unavailable"));
        } else if (prevCount != currCount) {
            double magnitude = prevCount <= 0 ? 1.0
                    : Math.abs(currCount - prevCount) / (double) prevCount;
            changes.add(new EnvironmentChange(
                    "NODE_FAILURE",
                    magnitude,
                    classify(magnitude, mildThreshold, severeThreshold),
                    "Server pool changed from " + prevCount + " to " + currCount));
        }

        // 3. Resource capacity change (cpu/ram/storage on surviving nodes)
        double capacityMagnitude = 0.0;
        int compared = 0;
        for (Map.Entry<String, ServerWrapper> e : currById.entrySet()) {
            ServerWrapper prev = prevById.get(e.getKey());
            if (prev == null) continue;
            ServerWrapper curr = e.getValue();
            capacityMagnitude += relativeDiff(prev.getCpu(), curr.getCpu())
                    + relativeDiff(prev.getRam(), curr.getRam())
                    + relativeDiff(prev.getStorage(), curr.getStorage());
            compared++;
        }
        if (compared > 0) {
            capacityMagnitude /= (compared * 3.0);
            if (capacityMagnitude > 1e-9) {
                changes.add(new EnvironmentChange(
                        "CAPACITY_CHANGE",
                        capacityMagnitude,
                        classify(capacityMagnitude, mildThreshold, severeThreshold),
                        "Mean resource capacity drift " + String.format("%.1f%%", capacityMagnitude * 100)));
            }
        }

        // 4. Bandwidth change
        double bandwidthMagnitude = 0.0;
        if (compared > 0) {
            double sum = 0.0;
            for (Map.Entry<String, ServerWrapper> e : currById.entrySet()) {
                ServerWrapper prev = prevById.get(e.getKey());
                if (prev == null) continue;
                sum += relativeDiff(prev.getBandwidth(), e.getValue().getBandwidth());
            }
            bandwidthMagnitude = sum / compared;
            if (bandwidthMagnitude > 1e-9) {
                changes.add(new EnvironmentChange(
                        "BANDWIDTH_CHANGE",
                        bandwidthMagnitude,
                        classify(bandwidthMagnitude, mildThreshold, severeThreshold),
                        "Mean bandwidth drift " + String.format("%.1f%%", bandwidthMagnitude * 100)));
            }
        }

        return changes;
    }

    public ChangeSeverity overallSeverity(List<EnvironmentChange> changes) {
        ChangeSeverity worst = ChangeSeverity.NONE;
        for (EnvironmentChange c : changes) {
            if (c.getSeverity().ordinal() > worst.ordinal()) {
                worst = c.getSeverity();
            }
        }
        return worst;
    }

    /**
     * Fraction of the archived population to reuse, adapted to severity.
     * Severe changes invalidate old solutions, so reuse is cut back to
     * preserve diversity; mild changes allow full reuse.
     */
    public double adaptReuseFraction(double baseReuseFraction, ChangeSeverity severity) {
        return switch (severity) {
            case NONE, MILD -> baseReuseFraction;
            case MODERATE -> baseReuseFraction * 0.6;
            case SEVERE -> baseReuseFraction * 0.3;
        };
    }

    private ChangeSeverity classify(double magnitude, double mildThreshold, double severeThreshold) {
        if (magnitude < mildThreshold) return ChangeSeverity.MILD;
        if (magnitude < severeThreshold) return ChangeSeverity.MODERATE;
        return ChangeSeverity.SEVERE;
    }

    private double relativeDiff(double oldVal, double newVal) {
        if (Math.abs(oldVal) < 1e-9) {
            return Math.abs(newVal) < 1e-9 ? 0.0 : 1.0;
        }
        return Math.abs(newVal - oldVal) / Math.abs(oldVal);
    }
}
