import React, { createContext, useCallback, useContext, useState } from 'react';

const DataSyncContext = createContext(null);

export function DataSyncProvider({ children }) {
  const [tasksVersion, setTasksVersion] = useState(0);
  const [edgeServersVersion, setEdgeServersVersion] = useState(0);
  const [cloudServersVersion, setCloudServersVersion] = useState(0);
  const [schedulerResultsVersion, setSchedulerResultsVersion] = useState(0);
  const [devicesVersion, setDevicesVersion] = useState(0);

  const notifyTasksChanged = useCallback(() => setTasksVersion(v => v + 1), []);
  const notifyEdgeServersChanged = useCallback(() => setEdgeServersVersion(v => v + 1), []);
  const notifyCloudServersChanged = useCallback(() => setCloudServersVersion(v => v + 1), []);
  const notifySchedulerResultsChanged = useCallback(() => setSchedulerResultsVersion(v => v + 1), []);
  const notifyDevicesChanged = useCallback(() => setDevicesVersion(v => v + 1), []);

  return (
    <DataSyncContext.Provider value={{
      tasksVersion,
      edgeServersVersion,
      cloudServersVersion,
      schedulerResultsVersion,
      devicesVersion,
      notifyTasksChanged,
      notifyEdgeServersChanged,
      notifyCloudServersChanged,
      notifySchedulerResultsChanged,
      notifyDevicesChanged,
    }}>
      {children}
    </DataSyncContext.Provider>
  );
}

export function useDataSync() {
  const ctx = useContext(DataSyncContext);
  if (!ctx) throw new Error('useDataSync must be used within DataSyncProvider');
  return ctx;
}
