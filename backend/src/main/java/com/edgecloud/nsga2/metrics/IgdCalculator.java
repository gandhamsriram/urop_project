package com.edgecloud.nsga2.metrics;

import com.edgecloud.nsga2.nsga2.Chromosome;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Inverted Generational Distance (IGD) calculator.
 *
 * <p>Mean Euclidean distance from each member of a reference front to its
 * nearest neighbour in the evaluated front, computed in min-max normalised
 * (latency, energy, cost) space defined by the reference front bounds.
 * Lower is better. Returns 0 for identical fronts and -1 when undefined
 * (empty reference or evaluated front).
 */
@Component
public class IgdCalculator {

    public double calculateIGD(List<Chromosome> evaluatedFront, List<Chromosome> referenceFront) {
        if (referenceFront == null || referenceFront.isEmpty()
                || evaluatedFront == null || evaluatedFront.isEmpty()) {
            return -1.0;
        }

        double minLat = Double.MAX_VALUE, maxLat = -Double.MAX_VALUE;
        double minEng = Double.MAX_VALUE, maxEng = -Double.MAX_VALUE;
        double minCost = Double.MAX_VALUE, maxCost = -Double.MAX_VALUE;
        for (Chromosome c : referenceFront) {
            minLat = Math.min(minLat, c.getTotalLatency());
            maxLat = Math.max(maxLat, c.getTotalLatency());
            minEng = Math.min(minEng, c.getTotalEnergy());
            maxEng = Math.max(maxEng, c.getTotalEnergy());
            minCost = Math.min(minCost, c.getTotalCost());
            maxCost = Math.max(maxCost, c.getTotalCost());
        }
        double rangeLat = Math.max(maxLat - minLat, 1e-9);
        double rangeEng = Math.max(maxEng - minEng, 1e-9);
        double rangeCost = Math.max(maxCost - minCost, 1e-9);

        double total = 0.0;
        for (Chromosome ref : referenceFront) {
            double best = Double.MAX_VALUE;
            for (Chromosome cand : evaluatedFront) {
                double dLat = (cand.getTotalLatency() - ref.getTotalLatency()) / rangeLat;
                double dEng = (cand.getTotalEnergy() - ref.getTotalEnergy()) / rangeEng;
                double dCost = (cand.getTotalCost() - ref.getTotalCost()) / rangeCost;
                double dist = Math.sqrt(dLat * dLat + dEng * dEng + dCost * dCost);
                if (dist < best) best = dist;
            }
            total += best;
        }
        return total / referenceFront.size();
    }
}
