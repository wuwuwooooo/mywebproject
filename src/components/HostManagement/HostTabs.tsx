interface PoolTab {
  key: string;
  label: string;
  count: number;
}

interface HostTabsProps {
  tabs: PoolTab[];
  activeKey: string;
  onChange: (key: string) => void;
}

export function HostTabs({ tabs, activeKey, onChange }: HostTabsProps) {
  return (
    <div className="host-management__tabs-wrap">
      <div className="host-management__tabs">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`host-management__tab${
              activeKey === tab.key ? ' host-management__tab--active' : ''
            }`}
            onClick={() => onChange(tab.key)}
          >
            {tab.label}
            <span className="host-management__tab-count">{tab.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
