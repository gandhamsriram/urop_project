package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.nsga2.Chromosome;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Population diversity monitor driving diversity-aware adaptive mutation.
 *
 * <p>Diversity is the mean pairwise normalised Hamming distance over a bounded
 * sample of the population (0 = identical, 1 = fully diverse). The adapted
 * mutation rate rises when diversity is low or the environment change is
 * severe, and relaxes when the population is already diverse. The rate is
 * always clamped to [minRate, maxRate].
 */
@Component
public class DiversityMonitor {

    private static final int MAX_PAIRS = 400;

    public double computeGeneDiversity(List<Chromosome> population) {
        if (population == null || population.size() < 2) return 0.0;
        int n = population.size();
        int geneLength = population.get(0).getGenes().length;
        if (geneLength == 0) return 0.0;

        double total = 0.0;
        int pairs = 0;
        int stride = Math.max(1, (n * n) / MAX_PAIRS);
        int step = Math.max(1, (int) Math.sqrt(stride));
        for (int i = 0; i < n && pairs < MAX_PAIRS; i += step) {
            for (int j = i + 1; j < n && pairs < MAX_PAIRS; j += step) {
                total += hammingFraction(population.get(i).getGenes(), population.get(j).getGenes());
                pairs++;
            }
        }
        return pairs == 0 ? 0.0 : total / pairs;
    }

    public double adaptMutationRate(double baseRate, double minRate, double maxRate,
                                    double diversity, ChangeSeverity severity) {
        double severityBoost = switch (severity) {
            case NONE, MILD -> 0.0;
            case MODERATE -> 0.02;
            case SEVERE -> 0.05;
        };
        // Below 0.5 diversity we boost mutation proportionally; above it we relax slightly.
        double diversityAdjustment = (0.5 - Math.min(1.0, Math.max(0.0, diversity))) * 0.1;
        double adapted = baseRate + diversityAdjustment + severityBoost;
        return Math.min(maxRate, Math.max(minRate, adapted));
    }

    private double hammingFraction(int[] a, int[] b) {
        int len = Math.min(a.length, b.length);
        if (len == 0) return 0.0;
        int diff = Math.abs(a.length - b.length);
        for (int i = 0; i < len; i++) {
            if (a[i] != b[i]) diff++;
        }
        return diff / (double) Math.max(a.length, b.length);
    }
}
