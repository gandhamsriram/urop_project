package com.edgecloud.nsga2.nsga2.enhanced;

import com.edgecloud.nsga2.nsga2.Chromosome;
import com.edgecloud.nsga2.nsga2.ServerWrapper;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * In-memory archive of the most recent optimisation run, used for warm-start
 * population reuse. Stores deep copies so later runs cannot mutate history.
 */
@Component
@Data
@NoArgsConstructor
public class OptimizationArchive {

    private List<Chromosome> lastFront = new ArrayList<>();
    private int[] recommendedGenes;
    private int taskCount;
    private List<ServerWrapper> serverSnapshot = new ArrayList<>();
    private boolean available = false;

    public synchronized void store(List<Chromosome> paretoFront, Chromosome recommended,
                                   int taskCount, List<ServerWrapper> servers) {
        this.lastFront = new ArrayList<>();
        if (paretoFront != null) {
            for (Chromosome c : paretoFront) {
                this.lastFront.add(c.copy());
            }
        }
        this.recommendedGenes = recommended != null ? recommended.getGenes().clone() : null;
        this.taskCount = taskCount;
        this.serverSnapshot = new ArrayList<>();
        if (servers != null) {
            for (ServerWrapper s : servers) {
                ServerWrapper copy = new ServerWrapper();
                copy.setId(s.getId());
                copy.setName(s.getName());
                copy.setServerType(s.getServerType());
                copy.setCpu(s.getCpu());
                copy.setRam(s.getRam());
                copy.setStorage(s.getStorage());
                copy.setBandwidth(s.getBandwidth());
                copy.setUnitCost(s.getUnitCost());
                copy.setProcessingPower(s.getProcessingPower());
                copy.setIdlePower(s.getIdlePower());
                this.serverSnapshot.add(copy);
            }
        }
        this.available = true;
    }

    public synchronized List<Chromosome> getFrontCopy() {
        List<Chromosome> copy = new ArrayList<>();
        for (Chromosome c : lastFront) {
            copy.add(c.copy());
        }
        return copy;
    }

    public synchronized void clear() {
        this.lastFront = new ArrayList<>();
        this.recommendedGenes = null;
        this.serverSnapshot = new ArrayList<>();
        this.available = false;
    }
}
