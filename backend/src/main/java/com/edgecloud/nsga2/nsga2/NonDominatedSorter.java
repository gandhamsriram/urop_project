package com.edgecloud.nsga2.nsga2;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Deb's Fast Non-Dominated Sorting Algorithm for NSGA-II.
 * Assigns Pareto ranks (1, 2, ...) to chromosomes in the population.
 */
@Component
public class NonDominatedSorter {

    public List<List<Chromosome>> sort(List<Chromosome> population) {
        int size = population.size();
        List<List<Chromosome>> fronts = new ArrayList<>();
        if (size == 0) return fronts;

        List<List<Integer>> dominatedSolutions = new ArrayList<>(size);
        int[] dominationCount = new int[size];

        for (int i = 0; i < size; i++) {
            dominatedSolutions.add(new ArrayList<>());
            dominationCount[i] = 0;
        }

        List<Integer> firstFrontIndices = new ArrayList<>();

        for (int i = 0; i < size; i++) {
            Chromosome p = population.get(i);
            for (int j = 0; j < size; j++) {
                if (i == j) continue;
                Chromosome q = population.get(j);

                if (p.dominates(q)) {
                    dominatedSolutions.get(i).add(j);
                } else if (q.dominates(p)) {
                    dominationCount[i]++;
                }
            }

            if (dominationCount[i] == 0) {
                p.setRank(1);
                firstFrontIndices.add(i);
            }
        }

        List<List<Integer>> frontIndicesList = new ArrayList<>();
        frontIndicesList.add(firstFrontIndices);

        List<Chromosome> firstFront = new ArrayList<>();
        for (int idx : firstFrontIndices) {
            firstFront.add(population.get(idx));
        }
        fronts.add(firstFront);

        int currentFrontIdx = 0;

        while (currentFrontIdx < frontIndicesList.size() && !frontIndicesList.get(currentFrontIdx).isEmpty()) {
            List<Integer> currentFrontIndices = frontIndicesList.get(currentFrontIdx);
            List<Integer> nextFrontIndices = new ArrayList<>();
            List<Chromosome> nextFront = new ArrayList<>();

            for (int pIndex : currentFrontIndices) {
                for (int qIndex : dominatedSolutions.get(pIndex)) {
                    dominationCount[qIndex]--;
                    if (dominationCount[qIndex] == 0) {
                        Chromosome q = population.get(qIndex);
                        q.setRank(currentFrontIdx + 2);
                        nextFrontIndices.add(qIndex);
                        nextFront.add(q);
                    }
                }
            }

            currentFrontIdx++;
            if (!nextFrontIndices.isEmpty()) {
                frontIndicesList.add(nextFrontIndices);
                fronts.add(nextFront);
            }
        }

        return fronts;
    }
}
