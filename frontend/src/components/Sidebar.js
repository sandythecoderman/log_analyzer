import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  RiDashboardLine,
  RiSearchLine,
  RiAlarmWarningLine,
  RiUserSettingsLine,
  RiFileShieldLine,
  RiSettingsLine,
  RiAuditLine,
  RiShieldCheckLine,
  RiEyeLine,
  RiBarChartLine,
  RiDatabase2Line,
  RiServerLine,
  RiGlobalLine
} from 'react-icons/ri';

const Sidebar = ({ user, collapsed, onToggle }) => {
  const location = useLocation();

  const menuItems = [
    {
      section: 'Overview',
      items: [
        {
          path: '/dashboard',
          label: 'Dashboard',
          icon: RiDashboardLine,
          description: 'System overview and key metrics'
        },
        {
          path: '/monitoring',
          label: 'Live Monitoring',
          icon: RiEyeLine,
          description: 'Real-time log monitoring'
        }
      ]
    },
    {
      section: 'Log Management',
      items: [
        {
          path: '/search',
          label: 'Log Search',
          icon: RiSearchLine,
          description: 'Advanced log search and filtering'
        },
        {
          path: '/analytics',
          label: 'Analytics',
          icon: RiBarChartLine,
          description: 'Log analytics and insights'
        }
      ]
    },
    {
      section: 'Security',
      items: [
        {
          path: '/alerts',
          label: 'Alerts & Rules',
          icon: RiAlarmWarningLine,
          description: 'Security alerts and rule management'
        },
        {
          path: '/threats',
          label: 'Threat Intelligence',
          icon: RiShieldCheckLine,
          description: 'Threat detection and analysis'
        },
        {
          path: '/compliance',
          label: 'Compliance',
          icon: RiFileShieldLine,
          description: 'Compliance reports and auditing'
        }
      ]
    },
    {
      section: 'Administration',
      items: [
        {
          path: '/users',
          label: 'User Management',
          icon: RiUserSettingsLine,
          description: 'User and role management',
          roles: ['Administrator']
        },
        {
          path: '/audit',
          label: 'Audit Logs',
          icon: RiAuditLine,
          description: 'System audit and activity logs',
          roles: ['Administrator', 'Analyst']
        },
        {
          path: '/settings',
          label: 'System Settings',
          icon: RiSettingsLine,
          description: 'System configuration and settings',
          roles: ['Administrator']
        }
      ]
    },
    {
      section: 'Data Sources',
      items: [
        {
          path: '/sources',
          label: 'Log Sources',
          icon: RiDatabase2Line,
          description: 'Configure log data sources'
        },
        {
          path: '/agents',
          label: 'Agents',
          icon: RiServerLine,
          description: 'Manage log collection agents'
        },
        {
          path: '/integrations',
          label: 'Integrations',
          icon: RiGlobalLine,
          description: 'Third-party integrations'
        }
      ]
    }
  ];

  const hasPermission = (roles) => {
    if (!roles || roles.length === 0) return true;
    return roles.includes(user?.role);
  };

  const isActive = (path) => {
    return location.pathname === path;
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <nav className="sidebar-nav">
        {menuItems.map((section, sectionIndex) => (
          <div key={sectionIndex} className="sidebar-section">
            <h3 className="sidebar-section-title">{section.section}</h3>
            <ul className="sidebar-menu">
              {section.items
                .filter(item => hasPermission(item.roles))
                .map((item, itemIndex) => {
                  const IconComponent = item.icon;
                  return (
                    <li key={itemIndex} className="sidebar-menu-item">
                      <NavLink
                        to={item.path}
                        className={`sidebar-menu-link ${isActive(item.path) ? 'active' : ''}`}
                        title={collapsed ? item.label : item.description}
                      >
                        <IconComponent className="sidebar-menu-icon" />
                        <span className="sidebar-menu-text">{item.label}</span>
                        {item.badge && (
                          <span className={`badge badge-${item.badge.type} ml-auto`}>
                            {item.badge.text}
                          </span>
                        )}
                      </NavLink>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}
      </nav>
      
      {/* Sidebar Footer */}
      <div className="sidebar-footer">
        <div className="sidebar-user-info">
          {!collapsed && (
            <div className="sidebar-user-details">
              <div className="sidebar-user-name">{user?.username}</div>
              <div className="sidebar-user-role">{user?.role}</div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;