import type { ThemeConfig } from 'antd'

/**
 * Lynear Wealth brand tokens.
 *
 * Lifted from the live apps so the back office reads as the same product:
 *   · mobile  — src/constants/colors.js (PRIMITIVES.brand, SEMANTIC_SCHEMES.light)
 *   · web     — src/config/theme.js (BRAND_PRIMARY / THEME_PRIMARY_DARK)
 *
 * Gold #E6AE00 is the identity colour; #AF9C65 is the interactive one (the web
 * app's antd primary) because white text clears contrast on it and does not on
 * the bright gold. Espresso is the dark surface behind the nav, matching the
 * mobile header card and onboarding gradient.
 */
export const COLORS = {
  // brand
  gold: '#E6AE00',
  goldDeep: '#B58800',
  goldDark: '#8A6800',
  primary: '#AF9C65',
  primaryDark: '#8C7D50',
  workflowAccent: '#937A47',
  espresso: '#1C1710',
  cream: '#FDF8E7',
  creamBorder: '#D5C7A5',
  infoBanner: '#F4EFD3',

  // capability accents — one per capability kind
  workflow: '#937A47',
  workflowBg: '#F4EFD3',
  screen: '#1E7B8B',
  screenBg: '#F2FDFE',
  backend: '#5F6644',
  backendBg: '#EEF3E4',
  approval: '#CE970A',
  approvalBg: '#FFF8E9',

  // status
  danger: '#DC2626',
  success: '#16A34A',
  warning: '#C79200',
  info: '#1E7B8B',
  approved: '#90BEA1',
  rejected: '#E8968A',
  pending: '#E5CF61',

  // ink & surfaces
  ink: '#141822',
  muted: '#7A7061',
  mutedCool: '#7E8DA6',
  line: '#E8DCBC',
  hairline: '#EDEBE4',
  canvas: '#F5F7FA',
}

/** Validated categorical chart palette — see components/charts.tsx. */
export const CHART_PALETTE = ['#B58800', '#0086A8', '#A85118', '#4F63B8', '#6D8412']

const FONT_SANS =
  "'Barlow', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif"

export const theme: ThemeConfig = {
  token: {
    colorPrimary: COLORS.primary,
    colorPrimaryHover: COLORS.primaryDark,
    colorPrimaryActive: COLORS.primaryDark,
    colorInfo: COLORS.info,
    colorSuccess: COLORS.success,
    colorError: COLORS.danger,
    colorWarning: COLORS.warning,
    colorTextBase: COLORS.ink,
    colorBgLayout: COLORS.canvas,
    colorBorder: COLORS.line,
    colorBorderSecondary: COLORS.hairline,
    colorLink: COLORS.workflowAccent,
    colorLinkHover: COLORS.primaryDark,
    borderRadius: 10,
    fontFamily: FONT_SANS,
    fontSize: 14,
    controlHeight: 36,
    wireframe: false,
  },
  components: {
    Layout: {
      headerBg: '#FFFFFF',
      siderBg: COLORS.espresso,
      bodyBg: COLORS.canvas,
      headerHeight: 60,
    },
    Menu: {
      darkItemBg: COLORS.espresso,
      darkSubMenuItemBg: '#14100A',
      darkItemColor: '#CFC6B2',
      darkItemSelectedBg: COLORS.gold,
      darkItemSelectedColor: COLORS.espresso,
      darkItemHoverBg: '#2E2618',
      darkItemHoverColor: '#F3E7C7',
      darkGroupTitleColor: '#8C8271',
      itemMarginInline: 8,
      itemBorderRadius: 8,
    },
    Card: { borderRadiusLG: 14, paddingLG: 20, colorBorderSecondary: COLORS.hairline },
    Table: {
      headerBg: '#FAF7EE',
      headerColor: '#4C452C',
      borderColor: '#F1EEE7',
      rowHoverBg: '#FCFAF3',
    },
    Steps: { iconSize: 30 },
    Tag: { borderRadiusSM: 12 },
    Descriptions: { labelBg: '#FAF7EE' },
    Statistic: { contentFontSize: 22 },
    Select: { optionSelectedBg: COLORS.primary, optionSelectedColor: '#FFFFFF' },
    Progress: { defaultColor: COLORS.gold },
    Switch: { colorPrimary: COLORS.primary },
    Segmented: { itemSelectedBg: COLORS.infoBanner, itemSelectedColor: '#6F5A2F' },
  },
}
