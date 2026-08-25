import { useMemo, useState } from 'react';
import { message } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { HOST_GROUPS, HOSTS, type Host, type HostEnvironment } from '../../data/mockHosts';
import { AddHostModal, type AddHostFormValues } from './AddHostModal';
import { HostGroupSidebar } from './HostGroupSidebar';
import { HostTable } from './HostTable';
import { HostFilterBar } from './HostFilterBar';
import '../../styles/hostManagement.css';

export function HostManagement() {
  const [hosts, setHosts] = useState<Host[]>(HOSTS);
  const [addHostOpen, setAddHostOpen] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState('all');
  const [groupSearch, setGroupSearch] = useState('');
  const [hostNameFilter, setHostNameFilter] = useState('');
  const [environmentFilter, setEnvironmentFilter] = useState<HostEnvironment | undefined>();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const groupScopedHosts = useMemo(() => {
    if (selectedGroupId === 'all') return hosts;
    return hosts.filter((h) => h.groupId === selectedGroupId);
  }, [selectedGroupId, hosts]);

  const filteredHosts = useMemo(() => {
    let result = groupScopedHosts;

    if (environmentFilter) {
      result = result.filter((h) => h.environment === environmentFilter);
    }

    if (hostNameFilter.trim()) {
      const keyword = hostNameFilter.trim().toLowerCase();
      result = result.filter((h) => h.name.toLowerCase().includes(keyword));
    }

    return result;
  }, [groupScopedHosts, environmentFilter, hostNameFilter]);

  const paginatedHosts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredHosts.slice(start, start + pageSize);
  }, [filteredHosts, currentPage, pageSize]);

  const selectedGroup = HOST_GROUPS.find((g) => g.id === selectedGroupId);
  const pageTitle = selectedGroup?.name ?? '所有主机';

  const handleReset = () => {
    setHostNameFilter('');
    setEnvironmentFilter(undefined);
    setCurrentPage(1);
  };

  const handleAddHost = (values: AddHostFormValues) => {
    const group = HOST_GROUPS.find((g) => g.id === values.groupId);
    const primaryIp = values.ip.split(';')[0]?.trim() || values.ip.trim();

    const newHost: Host = {
      id: crypto.randomUUID(),
      name: primaryIp,
      online: false,
      groupId: values.groupId,
      groupName: group?.name ?? values.groupId,
      environment: values.environment,
      os: 'CentOS Linux release 7.9.2009 (Core)',
      poolIds: [],
      runningTasks: 0,
      maxConcurrency: 3,
    };

    setHosts((prev) => [newHost, ...prev]);
    setAddHostOpen(false);
    setCurrentPage(1);
    message.success('主机添加任务已提交');
  };

  return (
    <div className="host-management">
      <aside className="host-management__sidebar">
        <HostGroupSidebar
          selectedGroupId={selectedGroupId}
          onSelectGroup={(id) => {
            setSelectedGroupId(id);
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
            <HostFilterBar
              hostName={hostNameFilter}
              onHostNameChange={(value) => {
                setHostNameFilter(value);
                setCurrentPage(1);
              }}
              selectedEnvironmentFilter={environmentFilter}
              onEnvironmentFilterChange={(value) => {
                setEnvironmentFilter(value);
                setCurrentPage(1);
              }}
              onReset={handleReset}
              onAddHost={() => setAddHostOpen(true)}
            />
          </div>
        </div>

        <div className="host-management__table-wrap">
          <HostTable
            hosts={paginatedHosts}
            selectedRowKeys={selectedRowKeys}
            onSelectChange={setSelectedRowKeys}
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
      </main>

      <div className="host-management__help-btn">
        <QuestionCircleOutlined />
      </div>

      <AddHostModal
        open={addHostOpen}
        onCancel={() => setAddHostOpen(false)}
        onSubmit={handleAddHost}
      />
    </div>
  );
}
