package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.model.Task;
import com.edgecloud.nsga2.nsga2.Chromosome;
import com.edgecloud.nsga2.nsga2.CrossoverOperator;
import com.edgecloud.nsga2.nsga2.CrowdingDistanceCalculator;
import com.edgecloud.nsga2.nsga2.FitnessEvaluator;
import com.edgecloud.nsga2.nsga2.KneePointSelector;
import com.edgecloud.nsga2.nsga2.MutationOperator;
import com.edgecloud.nsga2.nsga2.NonDominatedSorter;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import com.edgecloud.nsga2.nsga2.TournamentSelector;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/**
 * Change-Aware Enhanced NSGA-II (CA-NSGA-II).
 *
 * <p>Builds on the standard NSGA-II loop (tournament selection, single-point
 * crossover, elitist replacement) and adds four modular enhancements:
 * <ol>
 *   <li><b>Warm-start population reuse</b> — feasible solutions from the
 *       previous run are re-evaluated under current conditions, repaired or
 *       discarded, and topped up with fresh random candidates.</li>
 *   <li><b>Resource-aware feasibility repair</b> — allocations broken by node
 *       failures or capacity changes are reassigned to feasible servers.</li>
 *   <li><b>Change-severity detection</b> — workload / availability / capacity /
 *       bandwidth drift is classified as mild, moderate or severe and drives
 *       reuse and mutation behaviour.</li>
 *   <li><b>Diversity-aware adaptive mutation</b> — the mutation rate is adapted
 *       each generation from population diversity and change severity, bounded
 *       to [minRate, maxRate].</li>
 * </ol>
 */
@Component
@RequiredArgsConstructor
public class EnhancedNSGA2Optimizer {

    private final FitnessEvaluator fitnessEvaluator;
    private final NonDominatedSorter nonDominatedSorter;
    private final CrowdingDistanceCalculator crowdingDistanceCalculator;
    private final TournamentSelector tournamentSelector;
    private final CrossoverOperator crossoverOperator;
    private final MutationOperator mutationOperator;
    private final KneePointSelector kneePointSelector;
    private final EnvironmentChangeDetector changeDetector;
    private final FeasibilityRepairOperator repairOperator;
    private final DiversityMonitor diversityMonitor;

    public EnhancedNSGA2Result runEnhanced(
            List<Task> tasks,
            List<ServerWrapper> servers,
            int popSize,
            int generations,
            double crossoverRate,
            double baseMutationRate,
            double minMutationRate,
            double maxMutationRate,
            double reuseFraction,
            boolean adaptiveMutation,
            Set<Integer> failedServerIndices,
            List<Chromosome> archivedFront,
            int archivedTaskCount,
            List<ServerWrapper> archivedServers,
            double mildThreshold,
            double severeThreshold,
            Long seed) {

        long startTime = System.currentTimeMillis();
        if (tasks.isEmpty() || servers.isEmpty()) {
            EnhancedNSGA2Result empty = new EnhancedNSGA2Result();
            empty.setParetoFront(Collections.emptyList());
            empty.setChangeSeverity(ChangeSeverity.NONE);
            empty.setDetectedChanges(Collections.emptyList());
            empty.setExecutionTimeMs(0);
            return empty;
        }

        Random random = seed != null ? new Random(seed) : new Random();
        int taskCount = tasks.size();
        int serverCount = servers.size();
        Set<Integer> failed = failedServerIndices != null ? failedServerIndices : new HashSet<>();

        // 1. Change-severity detection (no history -> NONE).
        List<EnvironmentChange> changes;
        ChangeSeverity severity;
        if (archivedServers == null || archivedTaskCount < 0) {
            changes = Collections.emptyList();
            severity = ChangeSeverity.NONE;
        } else {
            changes = changeDetector.detect(archivedTaskCount, taskCount,
                    archivedServers, servers, failed.size(), mildThreshold, severeThreshold);
            severity = changeDetector.overallSeverity(changes);
        }

        // 2. Warm-start population reuse (severity-adapted).
        double effectiveReuse = changeDetector.adaptReuseFraction(
                clamp01(reuseFraction), severity);
        int reuseTarget = (int) Math.round(popSize * effectiveReuse);

        List<Chromosome> population = new ArrayList<>();
        int reused = 0;
        int repairedWarm = 0;
        int discardedWarm = 0;
        if (archivedFront != null && !archivedFront.isEmpty() && reuseTarget > 0) {
            List<Chromosome> candidates = new ArrayList<>(archivedFront);
            // Prefer diverse archive members first (crowding distance desc).
            candidates.sort(Comparator.comparingDouble(Chromosome::getCrowdingDistance).reversed());
            for (Chromosome archived : candidates) {
                if (reused >= reuseTarget) break;
                Chromosome c = resizeCopy(archived, taskCount, serverCount, random);
                FeasibilityRepairOperator.RepairReport report =
                        repairOperator.repair(c, tasks, servers, failed, random);
                repairedWarm += report.getRepairedCount();
                if (report.getUnrepairedCount() > 0) {
                    discardedWarm++;
                    continue; // discard invalid warm-start candidates
                }
                fitnessEvaluator.evaluate(c, tasks, servers);
                population.add(c);
                reused++;
            }
        }

        // 3. Diversity top-up with fresh random candidates.
        while (population.size() < popSize) {
            Chromosome c = new Chromosome(taskCount);
            for (int t = 0; t < taskCount; t++) {
                c.getGenes()[t] = random.nextInt(serverCount);
            }
            fitnessEvaluator.evaluate(c, tasks, servers);
            population.add(c);
        }

        List<List<Chromosome>> fronts = nonDominatedSorter.sort(population);
        for (List<Chromosome> front : fronts) {
            crowdingDistanceCalculator.calculate(front);
        }

        // 4. Generational loop with diversity-aware adaptive mutation.
        double mutationRateUsed = baseMutationRate;
        double diversity = diversityMonitor.computeGeneDiversity(population);
        for (int gen = 1; gen <= generations; gen++) {
            double currentMutation = baseMutationRate;
            if (adaptiveMutation) {
                diversity = diversityMonitor.computeGeneDiversity(population);
                currentMutation = diversityMonitor.adaptMutationRate(
                        baseMutationRate, minMutationRate, maxMutationRate, diversity, severity);
            }
            mutationRateUsed = currentMutation;

            List<Chromosome> offspring = new ArrayList<>();
            while (offspring.size() < popSize) {
                Chromosome parent1 = tournamentSelector.select(population, random);
                Chromosome parent2 = tournamentSelector.select(population, random);
                Chromosome[] children = crossoverOperator.crossover(parent1, parent2, crossoverRate, random);
                mutationOperator.mutate(children[0], serverCount, currentMutation, random);
                mutationOperator.mutate(children[1], serverCount, currentMutation, random);
                fitnessEvaluator.evaluate(children[0], tasks, servers);
                fitnessEvaluator.evaluate(children[1], tasks, servers);
                offspring.add(children[0]);
                if (offspring.size() < popSize) offspring.add(children[1]);
            }

            List<Chromosome> combined = new ArrayList<>(population);
            combined.addAll(offspring);
            List<List<Chromosome>> combinedFronts = nonDominatedSorter.sort(combined);

            List<Chromosome> nextGen = new ArrayList<>();
            int frontIdx = 0;
            while (frontIdx < combinedFronts.size()
                    && (nextGen.size() + combinedFronts.get(frontIdx).size()) <= popSize) {
                List<Chromosome> currentFront = combinedFronts.get(frontIdx);
                crowdingDistanceCalculator.calculate(currentFront);
                nextGen.addAll(currentFront);
                frontIdx++;
            }
            if (nextGen.size() < popSize && frontIdx < combinedFronts.size()) {
                List<Chromosome> lastFront = combinedFronts.get(frontIdx);
                crowdingDistanceCalculator.calculate(lastFront);
                lastFront.sort((c1, c2) -> Double.compare(c2.getCrowdingDistance(), c1.getCrowdingDistance()));
                int needed = popSize - nextGen.size();
                for (int i = 0; i < needed; i++) {
                    nextGen.add(lastFront.get(i));
                }
            }
            population = nextGen;
        }

        List<List<Chromosome>> finalFronts = nonDominatedSorter.sort(population);
        List<Chromosome> paretoFront = finalFronts.isEmpty()
                ? Collections.emptyList() : finalFronts.get(0);
        crowdingDistanceCalculator.calculate(paretoFront);
        Chromosome recommended = kneePointSelector.selectKneePoint(paretoFront);

        // 5. Guarantee a deployable recommendation: repair any genes that land
        // on known-failed servers (evolution may re-invade them when they still
        // look attractive to the fitness function) and re-evaluate.
        int finalRepaired = 0;
        int finalUnrepaired = 0;
        if (recommended != null && !failed.isEmpty()) {
            FeasibilityRepairOperator.RepairReport finalRepair =
                    repairOperator.repair(recommended, tasks, servers, failed, random);
            finalRepaired = finalRepair.getRepairedCount();
            finalUnrepaired = finalRepair.getUnrepairedCount();
            if (finalRepair.getMigrations() > 0) {
                fitnessEvaluator.evaluate(recommended, tasks, servers);
            }
        }

        // 5. Diagnostics on the recommended solution.
        int infeasible = 0;
        int deadlineViolations = 0;
        double loadImbalance = 0.0;
        if (recommended != null) {
            infeasible = repairOperator.countInfeasible(recommended, tasks, servers, failed);
            deadlineViolations = countDeadlineViolations(recommended, tasks, servers);
            loadImbalance = computeLoadImbalance(recommended, tasks, servers);
        }
        double finalDiversity = diversityMonitor.computeGeneDiversity(population);

        EnhancedNSGA2Result result = new EnhancedNSGA2Result();
        result.setParetoFront(paretoFront);
        result.setRecommended(recommended);
        result.setChangeSeverity(severity);
        result.setDetectedChanges(changes);
        result.setReusedCount(reused);
        result.setRepairedCount(repairedWarm + finalRepaired);
        result.setUnrepairedCount(discardedWarm + finalUnrepaired);
        result.setMigrations(0); // set by caller against previous recommendation
        result.setInfeasibleCount(infeasible);
        result.setDeadlineViolations(deadlineViolations);
        result.setLoadImbalance(loadImbalance);
        result.setDiversityScore(finalDiversity);
        result.setMutationRateUsed(mutationRateUsed);
        result.setExecutionTimeMs(System.currentTimeMillis() - startTime);
        return result;
    }

    /**
     * Resizes an archived chromosome to the current task count: genes are kept
     * where possible, new tasks get random servers, and out-of-range genes are
     * re-randomised. The copy is re-evaluated by the caller.
     */
    private Chromosome resizeCopy(Chromosome archived, int taskCount, int serverCount, Random random) {
        Chromosome c = new Chromosome(taskCount);
        int[] old = archived.getGenes();
        for (int i = 0; i < taskCount; i++) {
            if (i < old.length && old[i] >= 0 && old[i] < serverCount) {
                c.getGenes()[i] = old[i];
            } else {
                c.getGenes()[i] = random.nextInt(serverCount);
            }
        }
        return c;
    }

    private int countDeadlineViolations(Chromosome chromosome, List<Task> tasks, List<ServerWrapper> servers) {
        int violations = 0;
        int[] genes = chromosome.getGenes();
        for (int i = 0; i < genes.length && i < tasks.size(); i++) {
            int s = genes[i];
            if (s < 0 || s >= servers.size()) {
                violations++;
                continue;
            }
            FitnessEvaluator.TaskMetrics tm = fitnessEvaluator.calculateTaskMetrics(tasks.get(i), servers.get(s));
            if (tasks.get(i).getDeadline() > 0 && tm.latency() > tasks.get(i).getDeadline()) {
                violations++;
            }
        }
        return violations;
    }

    private double computeLoadImbalance(Chromosome chromosome, List<Task> tasks, List<ServerWrapper> servers) {
        int m = servers.size();
        double[] cpuLoad = new double[m];
        for (int i = 0; i < chromosome.getGenes().length && i < tasks.size(); i++) {
            int s = chromosome.getGenes()[i];
            if (s >= 0 && s < m) cpuLoad[s] += tasks.get(i).getCpuRequirement();
        }
        double mean = 0.0;
        double[] util = new double[m];
        for (int j = 0; j < m; j++) {
            util[j] = cpuLoad[j] / Math.max(servers.get(j).getCpu(), 0.1);
            mean += util[j];
        }
        mean /= Math.max(m, 1);
        double variance = 0.0;
        for (int j = 0; j < m; j++) {
            variance += (util[j] - mean) * (util[j] - mean);
        }
        return m == 0 ? 0.0 : Math.sqrt(variance / m);
    }

    private double clamp01(double v) {
        return Math.min(1.0, Math.max(0.0, v));
    }
}
