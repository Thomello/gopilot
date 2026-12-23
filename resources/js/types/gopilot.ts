export interface Branding {
    title: string;
    description: string;
    primaryColor: string;
    sidebarColor: string;
    logoUrl: string;
    loginBgUrl: string;
    loaderUrl?: string;
}

export interface MenuNode {
    id: number;
    menu_id: number;
    title: string;
    url: string;
    target: string;
    icon_class: string;
    color?: string;
    parent_id?: number | null;
    order: number;
    route?: string;
    children?: MenuNode[];
}

export interface DataTypeNav {
    id: number;
    name: string;
    slug: string;
    display_name_singular: string;
    display_name_plural: string;
    icon?: string | null;
}

export interface AlertButton {
    label: string;
    link: string;
    style?: 'primary' | 'secondary' | 'danger';
}

export interface GoPilotAlert {
    name: string;
    type: 'info' | 'warning' | 'success' | 'danger';
    title?: string;
    text?: string;
    buttons?: AlertButton[];
}

export interface DimmerCard {
    id: string;
    icon: string;
    title: string;
    description: string;
    imageUrl: string;
    buttonLabel: string;
    linkUrl: string;
    count: number;
}

export interface RoleSummary {
    id: number;
    name: string;
    display_name: string;
    permission_count: number;
    created_at: string;
}

export interface PermissionItem {
    id: number;
    key: string;
    table_name?: string | null;
}

export interface PermissionGroup {
    group: string;
    permissions: PermissionItem[];
}

export interface GoPilotSharedProps {
    prefix: string;
    version: string;
    showDevTips?: boolean;
    branding: Branding;
    adminMenu: MenuNode[];
    breadNav: DataTypeNav[];
    permissions: Record<string, boolean>;
    alerts?: GoPilotAlert[];
    auth?: {
        user?: {
            id: number;
            name: string;
            email: string;
            avatar?: string;
        } | null;
    };
}
