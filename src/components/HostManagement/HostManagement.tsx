import { useMemo, useState } from 'react';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { HOST_GROUPS, HOST_RESOURCE_POOLS, HOSTS } from '../../data/mockHosts';
import { getPoolTaskStats } from '../../utils/poolTaskUtils';
import { HostGroupSidebar } from './HostGroupSidebar';
import { HostTable } from './HostTable';
import { HostFilterBar } from './HostFilterBar';
import { HostTabs } from './HostTabs';
import { PoolViewSwitcher } from './PoolViewSwitcher';
import { PoolTaskPanel } from './PoolTaskPanel';
import '../../styles/hostManagement.css';

type PoolSubView = 'hosts' | 'tasks';

export function HostManagement() {
  const [selectedGroupId, setSelectedGroupId] = useState('all');
  const [activePoolTab, setActivePoolTab] = useState('all');
  const [activeSubView, setActiveSubView] = useState<PoolSubView>('hosts');
  const [groupSearch, setGroupSearch] = useState('');
  const [hostNameFilter, setHostNameFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState<string | undefined>();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const isPoolView = activePoolTab !== 'all';
  const showHostList = !isPoolView || activeSubView === 'hosts';

  const groupScopedHosts = useMemo(() => {
    if (selectedGroupId === 'all') return HOSTS;
    return HOSTS.filter((h) => h.groupId === selectedGroupId);
  }, [selectedGroupId]);

  const poolTabs = useMemo(
    () => [
      { key: 'all', label: '全部主机', count: groupScopedHosts.length },
      ...HOST_RESOURCE_POOLS.map((pool) => ({
        key: pool.id,
        label: pool.name,
        count: groupScopedHosts.filter((h) => h.poolIds.includes(pool.id)).length,
      })),
    ],
    [groupScopedHosts],
  );

  const poolScopedHosts = useMemo(() => {
    if (activePoolTab === 'all') return groupScopedHosts;
    return groupScopedHosts.filter((h) => h.poolIds.includes(activePoolTab));
  }, [groupScopedHosts, activePoolTab]);

  const filteredHosts = useMemo(() => {
    let result = poolScopedHosts;

    if (groupFilter) {
      result = result.filter((h) => h.groupId === groupFilter);
    }

    if (hostNameFilter.trim()) {
      const keyword = hostNameFilter.trim().toLowerCase();
      result = result.filter((h) => h.name.toLowerCase().includes(keyword));
    }

    return result;
  }, [poolScopedHosts, groupFilter, hostNameFilter]);

  const taskStats = useMemo(
    () => (isPoolView ? getPoolTaskStats(activePoolTab) : null),
    [activePoolTab, isPoolView],
  );

  const paginatedHosts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredHosts.slice(start, start + pageSize);
  }, [filteredHosts, currentPage, pageSize]);

  const selectedGroup = HOST_GROUPS.find((g) => g.id === selectedGroupId);
  const pageTitle = selectedGroup?.name ?? '所有主机';

  const taskTotal = taskStats
    ? taskStats.queued + taskStats.running + taskStats.completed
    : 0;

  const handleReset = () => {
    setHostNameFilter('');
    setGroupFilter(undefined);
    setCurrentPage(1);
  };

  return (
    <div className="host-management">
      <aside className="host-management__sidebar">
        <HostGroupSidebar
          selectedGroupId={selectedGroupId}
          onSelectGroup={(id) => {
            setSelectedGroupId(id);
            setActivePoolTab('all');
            setActiveSubView('hosts');
            setCurrentPage(1);
          }}
          searchText={groupSearch}
          onSearchChange={setGroupSearch}
        />
      </aside>

      <main className="host-management__main">
        <div className="host-management__page-header">
          <div className="host-management__title-row">
            <div className="host-management__title-left">
              <h2 className="host-management__title">{pageTitle}</h2>
            </div>
            {isPoolView && (
              <PoolViewSwitcher
                value={activeSubView}
                onChange={setActiveSubView}
                hostCount={poolScopedHosts.length}
                taskCount={taskTotal}
              />
            )}
          </div>

          <div className="host-management__tab-toolbar">
            <div className="host-management__tab-toolbar-tabs">
              <HostTabs
                activeKey={activePoolTab}
                onChange={(key) => {
                  setActivePoolTab(key);
                  setActiveSubView('hosts');
                  setCurrentPage(1);
                }}
                tabs={poolTabs}
              />
            </div>

            {showHostList && (
              <HostFilterBar
                hostName={hostNameFilter}
                onHostNameChange={(value) => {
                  setHostNameFilter(value);
                  setCurrentPage(1);
                }}
                selectedGroupFilter={groupFilter}
                onGroupFilterChange={(value) => {
                  setGroupFilter(value);
                  setCurrentPage(1);
                }}
                onReset={handleReset}
              />
            )}
          </div>
        </div>

        {showHostList && (
          <div className="host-management__table-wrap">
            <HostTable
              hosts={paginatedHosts}
              selectedRowKeys={selectedRowKeys}
              onSelectChange={setSelectedRowKeys}
              activePoolId={isPoolView ? activePoolTab : undefined}
              pagination={{
                current: currentPage,
                pageSize,
                total: filteredHosts.length,
              }}
              onPaginationChange={(page, size) => {
                setCurrentPage(page);
                setPageSize(size);
              }}
            />
          </div>
        )}

        {isPoolView && activeSubView === 'tasks' && (
          <PoolTaskPanel poolId={activePoolTab} />
        )}
      </main>

      <div className="host-management__help-btn">
        <QuestionCircleOutlined />
      </div>
    </div>
  );
}
