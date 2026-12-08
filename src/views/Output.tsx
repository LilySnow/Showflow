// The audience output window.
import { useEffect, useState } from 'react';
import type { LiveState } from '../../shared/types';
import { EMPTY_LIVE } from '../../shared/defaults';
import { api } from '../api';
import { LiveScreen } from '../components/LiveScreen';
import { useRemoteKeys } from './remoteKeys';

export function Output() {
  const [live, setLive] = useState<LiveState>(EMPTY_LIVE);
  useEffect(() => {
    void api().live.get().then(setLive);
    return api().live.onState(setLive);
  }, []);
  useRemoteKeys();
  return (
    <div className="output-root">
      <LiveScreen live={live} />
    </div>
  );
}
