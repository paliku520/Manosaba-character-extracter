import { useBackendEvent } from '../bridge/events';
import { translate } from '../i18n/i18n';
import { appStore, clearProgress, setStatus, showProgress, switchTab } from '../store/appStore';
import { toast } from '../components/toast/toastStore';

/**
 * 外壳级后端事件：
 *  - status / progress：状态栏与进度条（含任务栏进度）
 *  - res_monitor：调试模式资源监视（内存 / CPU；FPS 与窗口尺寸由 useResMonitor 前端采集）
 *  - cache_cleared：清除缓存完成提示
 * 其余事件（load_complete / data_ready / export_* / update_result …）在对应模块迁移时接入。
 */
export function useShellEvents(): void {
  useBackendEvent('status', (p) => setStatus(p?.text ?? '', true));

  useBackendEvent('progress', (p) => showProgress(p));

  useBackendEvent('res_monitor', (p) => {
    const res = appStore.getState().res;
    appStore.setState({ res: { ...res, mem: p.mem_mb, cpu: p.cpu } });
  });

  useBackendEvent('cache_cleared', (r) => {
    clearProgress();
    switchTab('info');
    toast(translate('log.temp_cleared', { path: r.temp_dir }), 'success');
  });
}
