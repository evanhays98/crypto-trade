import { useEffect, useState } from 'react';
import { useAppSettingsFn, useAppSettingsStore } from '@/shared/globalStore/appSettings/appSettingsStore';

export const useSaveAppSettings = () => {
  const appSettings = useAppSettingsStore();
  const { saveInDb, loadDb } = useAppSettingsFn();

  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      await loadDb();
      setIsLoaded(true);
    })();
  }, [loadDb]);

  useEffect(() => {
    if (!isLoaded) return;
    (async () => {
      await saveInDb();
    })();
  }, [isLoaded, saveInDb, appSettings]);

  return isLoaded;
};