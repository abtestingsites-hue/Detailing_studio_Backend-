export interface PlanDefinition {
  code: string;
  name: string;
  tagline: string;
  cardMessage: string;
  description: string;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  annualSavings: number;
  annualDiscountPercent: number;
  badge: string | null;
  recommended: boolean;
  isCustom: boolean;
  isPublic: boolean;
  tierOrder: number;
  limits: {
    maxBranches: number;
    maxTechnicians: number;
    aiQueriesPerMonth: number;
    maxStorageGb: number;
  };
  includedCapacity?: string[];
  positioningScope?: string;
  features: string[];
  featureHighlights: string[];
  pillarHighlights?: {
    title: string;
    items: string[];
  }[];
}

export const DEFAULT_GST_RATE_PERCENT = 18.0;

export const ADDITIONAL_BRANCH_ADDON = {
  priceMonthly: 2499,
  priceYearly: 25000,
  currency: 'INR',
  description: 'Optional additional branch add-on for Business plan (ideal for 4-5 branch studios without Enterprise overhead)',
};

export const THIRD_PARTY_BILLING_TERMS =
  'Business and Enterprise features are subject to applicable terms, usage limits and fair-use policies. Third-party API subscriptions, telephony, WhatsApp messaging, Meta advertising spend, external advertising platform fees, AI model consumption beyond included allowances and other external service charges are billed separately unless expressly included in a written agreement. Applicable taxes are additional. Integrations are subject to provider availability and permissions.';

export const FOUR_TIER_PLANS: Record<string, PlanDefinition> = {
  STARTER: {
    code: 'STARTER',
    name: 'Starter',
    tagline: 'Complete Workshop Foundation',
    cardMessage: 'Everything you need to run your automotive studio.',
    description: 'Everything an independent automotive studio needs to manage its daily operations, customers and workshop workflow from one platform.',
    priceMonthly: 4999,
    priceYearly: 50000,
    currency: 'INR',
    annualSavings: 9988, // (4999 * 12) - 50000 = 59988 - 50000 = 9988
    annualDiscountPercent: 17,
    badge: null,
    recommended: false,
    isCustom: false,
    isPublic: true,
    tierOrder: 1,
    limits: {
      maxBranches: 1,
      maxTechnicians: 5,
      aiQueriesPerMonth: 30, // 30 AI Copilot queries/month as per specification
      maxStorageGb: 10,
    },
    includedCapacity: [
      '1 active branch',
      'Up to 5 technicians and staff',
      '30 AI Copilot queries / month',
    ],
    positioningScope:
      'Essential studio operations: basic CRM, vehicle records, service catalogue, quotations and approvals, and 10-stage workshop flow.',
    featureHighlights: [
      '1 Active branch location & 5 staff accounts',
      'Complete 10-stage workshop Kanban workflow',
      'Customer directory & vehicle registry',
      'Service catalogue & customized quotations',
      'Basic inventory management & low-stock alerts',
      'GST-compliant invoicing & payment tracking',
      'Standard customer live tracking portal',
      'Before/after inspection photographs',
      '30 AI Studio Copilot queries/month',
      'Standard operational dashboard & revenue reports',
    ],
    features: [
      'crm_basic',
      'customer_vehicle_registry',
      'basic_enquiries_followups',
      'service_catalogue',
      'service_categories_images',
      'quotations_approvals',
      'workshop_10_stage_flow',
      'technician_assignments',
      'work_progress_qc',
      'vehicle_delivery_tracking',
      'basic_invoicing_gst',
      'payment_recording',
      'outstanding_invoice_tracking',
      'basic_expense_recording',
      'basic_inventory',
      'stock_alerts',
      'standard_customer_portal',
      'vehicle_progress_timeline',
      'before_after_photographs',
      'standard_notifications',
      'employee_directory_attendance',
      'basic_dashboard_reports',
      'revenue_job_reports',
      'ai_copilot_30',
      'standard_support',
    ],
    pillarHighlights: [
      {
        title: 'Customer Operations',
        items: ['Customer directory', 'Vehicle registry', 'Basic enquiry tracking', 'Communication records', 'Basic follow-ups'],
      },
      {
        title: 'Service Management',
        items: ['Service catalogue & pricing', 'Service categories & images', 'Quotation generation', 'Customer approvals'],
      },
      {
        title: 'Workshop & Floor',
        items: ['Job card creation', '10-stage workshop workflow', 'Technician assignments', 'Work progress & QC', 'Delivery tracking'],
      },
      {
        title: 'Finance & Inventory',
        items: ['GST-configurable billing', 'Payment recording', 'Outstanding receivables', 'Basic material tracking & alerts'],
      },
      {
        title: 'Customer Experience & AI',
        items: ['Standard live tracking portal', 'Progress timeline', 'Before/after photos', '30 AI Copilot queries/month'],
      },
    ],
  },

  BUSINESS: {
    code: 'BUSINESS',
    name: 'Business',
    tagline: 'Growth, Customer Experience & Business Management',
    cardMessage: 'Turn your growing studio into a connected, data-driven business.',
    description: 'For growing automotive studios that need advanced customer acquisition, financial control, marketing management and a premium customer experience.',
    priceMonthly: 8999,
    priceYearly: 90000,
    currency: 'INR',
    annualSavings: 17988, // (8999 * 12) - 90000 = 107988 - 90000 = 17988
    annualDiscountPercent: 17,
    badge: 'RECOMMENDED',
    recommended: true,
    isCustom: false,
    isPublic: true,
    tierOrder: 2,
    limits: {
      maxBranches: 3,
      maxTechnicians: 15,
      aiQueriesPerMonth: 250,
      maxStorageGb: 50,
    },
    includedCapacity: [
      'Up to 3 active branches',
      'Up to 15 technicians and staff',
      '250 AI Copilot queries / month',
    ],
    positioningScope:
      'Everything in Starter, plus omnichannel lead management, customer-facing 3D progress dashboard, full CRM, finance management integrated with billing and purchases, marketing/campaign management and monthly business analysis reports.',
    featureHighlights: [
      'Everything in Starter, plus:',
      'Up to 3 branches (4-5 branches via optional add-on)',
      '15 Staff & technician accounts',
      'Dedicated CRM workspace & omnichannel lead pipeline',
      'Interactive 3D vehicle viewer for cars & superbikes',
      'Live panel-level service tracking & scrub comparison slider',
      'Dedicated financial workspace, POs & supplier management',
      'Marketing campaign management (Meta/FB/IG where connected)',
      'Business intelligence, monthly P&L & branch-level margins',
      '250 AI Studio Copilot queries/month & priority support',
    ],
    features: [
      // All Starter Features
      'crm_basic',
      'customer_vehicle_registry',
      'basic_enquiries_followups',
      'service_catalogue',
      'service_categories_images',
      'quotations_approvals',
      'workshop_10_stage_flow',
      'technician_assignments',
      'work_progress_qc',
      'vehicle_delivery_tracking',
      'basic_invoicing_gst',
      'payment_recording',
      'outstanding_invoice_tracking',
      'basic_expense_recording',
      'basic_inventory',
      'stock_alerts',
      'standard_customer_portal',
      'vehicle_progress_timeline',
      'before_after_photographs',
      'standard_notifications',
      'employee_directory_attendance',
      'basic_dashboard_reports',
      // Business Exclusives - CRM & Omnichannel
      'crm_omnichannel_leads',
      'lead_pipeline_stages',
      'lead_assignment_rules',
      'website_lead_capture',
      'whatsapp_social_leads',
      'automated_followups',
      'customer_interaction_history',
      'sales_conversion_analytics',
      'ai_enquiry_summaries',
      'lead_prioritization',
      'workflow_automations',
      'automated_followups_reminders',
      // Business Exclusives - Interactive 3D Experience
      'portal_3d_vehicle',
      'vehicle_panel_visualization',
      'car_and_bike_3d_viewer',
      'customer_vehicle_mapping',
      'panel_level_service_tracking',
      'customer_visible_process_updates',
      'before_after_panel_comparisons',
      'photo_video_gallery',
      'customer_approval_workflows',
      'workshop_photo_timeline',
      'customer_facing_notifications',
      'enhanced_portal_branding',
      // Business Exclusives - Advanced Finance & Purchasing
      'advanced_financial_management',
      'purchase_orders_management',
      'advanced_inventory_procurement',
      'supplier_management_po',
      'supplier_management_materials',
      'receivables_aging_monitor',
      'service_level_profitability',
      'expense_trend_monitoring',
      'budget_performance_summaries',
      // Business Exclusives - Marketing & Campaigns
      'marketing_campaign_workspace',
      'campaign_scheduling_planning',
      'meta_fb_ig_integrations',
      'creative_content_management',
      'lead_source_attribution',
      'marketing_roi_reporting',
      // Business Exclusives - Business Intelligence
      'business_intelligence_monthly',
      'branch_level_analytics',
      'branch_level_margins',
      'customer_retention_analytics',
      'technician_productivity_matrix',
      'advanced_technician_reports',
      'revenue_trend_forecasting',
      'advanced_business_analytics',
      'ai_business_summaries',
      'additional_branch_addon_eligible',
      'ai_copilot_250',
      'priority_support',
      'assisted_onboarding',
    ],
    pillarHighlights: [
      {
        title: 'Advanced CRM & Omnichannel Leads',
        items: ['Dedicated CRM pipeline', 'Lead assignment & tracking', 'Website & WhatsApp capture', 'Automated follow-ups', 'Conversion analytics'],
      },
      {
        title: 'Interactive 3D Customer Experience',
        items: ['Interactive 3D car & bike viewer', 'Panel-level progress synchronization', 'Before/after split slider', 'Customer approval workflows'],
      },
      {
        title: 'Advanced Financial Management',
        items: ['Dedicated finance workspace', 'Purchase & supplier management', 'Expense trend monitoring', 'Service-level profitability'],
      },
      {
        title: 'Marketing & Campaigns',
        items: ['Campaign planning & scheduling', 'Meta (FB/IG) lead sync where configured', 'Lead source analytics', 'Marketing ROI reports'],
      },
      {
        title: 'Business Intelligence & Scale',
        items: ['Monthly business analysis', 'Branch performance & margins', 'Technician productivity', '250 AI Copilot queries/month'],
      },
    ],
  },

  ENTERPRISE: {
    code: 'ENTERPRISE',
    name: 'Enterprise',
    tagline: 'Intelligence, Automation and Multi-Branch Governance',
    cardMessage: 'Manage every branch. Understand every number. Scale with intelligence.',
    description: 'For established automotive groups and multi-branch brands that require centralized operations, advanced customer acquisition and organization-wide business intelligence.',
    priceMonthly: 15999,
    priceYearly: 160000,
    currency: 'INR',
    annualSavings: 31988, // (15999 * 12) - 160000 = 191988 - 160000 = 31988
    annualDiscountPercent: 17,
    badge: 'MULTI-BRANCH & AI',
    recommended: false,
    isCustom: false,
    isPublic: true,
    tierOrder: 3,
    limits: {
      maxBranches: 10,
      maxTechnicians: 50, // 50 staff members as per updated specification
      aiQueriesPerMonth: 1000, // 1,000 AI Copilot queries/month as per updated specification
      maxStorageGb: 250,
    },
    includedCapacity: [
      'Up to 10 active branches',
      'Up to 50 technicians and staff',
      '1,000 AI Copilot queries / month',
    ],
    positioningScope:
      'Everything in Business, plus dedicated CRM with AI voice assistance for front desk and sales, advanced marketing intelligence including strategy and competitor-ad analysis, and weekly business analysis reports.',
    featureHighlights: [
      'Everything in Business, plus:',
      'Up to 10 active branches & 50 staff accounts',
      'Centralized multi-branch governance & executive HQ',
      'Inter-branch inventory transfers & logistics',
      'AI Voice Operations (Front-desk call assistant & booking)*',
      'Marketing Strategy Intelligence (Public competitor ad analysis)',
      'Financial Intelligence (Automated expense analysis & forecasting)',
      'Organization-wide staff management & centralized pricing',
      'Weekly executive performance & business risk alerts',
      '1,000 AI Studio Copilot queries/month & dedicated onboarding',
    ],
    features: [
      // All Starter & Business Features Inherited
      'crm_basic',
      'customer_vehicle_registry',
      'basic_enquiries_followups',
      'service_catalogue',
      'service_categories_images',
      'quotations_approvals',
      'workshop_10_stage_flow',
      'technician_assignments',
      'work_progress_qc',
      'vehicle_delivery_tracking',
      'basic_invoicing_gst',
      'payment_recording',
      'outstanding_invoice_tracking',
      'basic_expense_recording',
      'basic_inventory',
      'stock_alerts',
      'standard_customer_portal',
      'vehicle_progress_timeline',
      'before_after_photographs',
      'standard_notifications',
      'employee_directory_attendance',
      'basic_dashboard_reports',
      'crm_omnichannel_leads',
      'lead_pipeline_stages',
      'lead_assignment_rules',
      'website_lead_capture',
      'whatsapp_social_leads',
      'automated_followups',
      'customer_interaction_history',
      'sales_conversion_analytics',
      'ai_enquiry_summaries',
      'lead_prioritization',
      'portal_3d_vehicle',
      'car_and_bike_3d_viewer',
      'customer_vehicle_mapping',
      'panel_level_service_tracking',
      'before_after_panel_comparisons',
      'customer_approval_workflows',
      'workshop_photo_timeline',
      'customer_facing_notifications',
      'advanced_financial_management',
      'purchase_orders_management',
      'supplier_management_materials',
      'receivables_aging_monitor',
      'service_level_profitability',
      'expense_trend_monitoring',
      'budget_performance_summaries',
      'marketing_campaign_workspace',
      'campaign_scheduling_planning',
      'meta_fb_ig_integrations',
      'creative_content_management',
      'lead_source_attribution',
      'marketing_roi_reporting',
      'business_intelligence_monthly',
      'branch_level_margins',
      'customer_retention_analytics',
      'technician_productivity_matrix',
      'revenue_trend_forecasting',
      // Enterprise Exclusives - AI Voice Operations
      'voice_operations_call_assistant',
      'voice_incoming_qualification',
      'voice_appointment_booking',
      'voice_crm_synchronization',
      'voice_call_summaries_handoff',
      // Enterprise Exclusives - Marketing Strategy Intelligence
      'marketing_strategy_intelligence',
      'public_competitor_ad_analysis',
      'competitor_messaging_insights',
      'audience_segmentation_ai',
      'cross_channel_effectiveness',
      // Enterprise Exclusives - Financial Intelligence
      'financial_performance_intelligence',
      'automated_expense_cost_optimization',
      'branch_profitability_comparison',
      'predictive_revenue_forecasting',
      'consolidated_financial_reporting',
      // Enterprise Exclusives - Multi-Branch Governance
      'centralized_multibranch_governance',
      'consolidated_organization_dashboard',
      'interbranch_inventory_transfers',
      'centralized_pricing_policies',
      'orgwide_staff_management',
      'cross_branch_customer_visibility',
      // Enterprise Exclusives - Executive Reporting & Support
      'weekly_executive_reporting',
      'business_risk_alerts',
      'enterprise_priority_support',
      'dedicated_onboarding_manager',
      'priority_technical_escalation',
      'ai_copilot_1000',
    ],
    pillarHighlights: [
      {
        title: 'Intelligent Call & Voice Operations',
        items: ['AI front-desk call qualification', 'Automated appointment booking', 'CRM call summaries & human handoff (Requires telephony integration)'],
      },
      {
        title: 'Marketing Strategy Intelligence',
        items: ['Campaign strategy recommendations', 'Public competitor ad analysis', 'Audience segmentation & budget forecasting'],
      },
      {
        title: 'Financial Performance Intelligence',
        items: ['Automated cost optimization recommendations', 'Branch profitability comparisons', 'Consolidated financial reports & revenue forecasting'],
      },
      {
        title: 'Centralized Multi-Branch Governance',
        items: ['Centralized HQ dashboard for up to 10 branches', 'Inter-branch stock transfers', 'Organization-wide staff & pricing governance'],
      },
      {
        title: 'Executive Intelligence & Escalation',
        items: ['Weekly executive analysis', 'Business risk alerts', 'Dedicated onboarding & priority technical escalation', '1,000 AI queries/month'],
      },
    ],
  },

  CUSTOM: {
    code: 'CUSTOM',
    name: 'Custom',
    tagline: 'Organizational Scale & Bespoke Architecture',
    cardMessage: 'An operating platform configured around your organization.',
    description: 'Flexible operating infrastructure for large automotive networks, franchises and specialized business groups.',
    priceMonthly: 0,
    priceYearly: 0,
    currency: 'INR',
    annualSavings: 0,
    annualDiscountPercent: 0,
    badge: 'TAILORED INFRASTRUCTURE',
    recommended: false,
    isCustom: true,
    isPublic: true,
    tierOrder: 4,
    limits: {
      maxBranches: 999,
      maxTechnicians: 9999,
      aiQueriesPerMonth: 100000,
      maxStorageGb: 5000,
    },
    includedCapacity: [
      'Flexible branch allocation',
      'Custom staff allocation',
      'Configurable AI usage & limits',
    ],
    positioningScope:
      'Tailored enterprise architecture: multiple legal entities, custom integrations, dedicated account management, custom SLA, and bespoke deployment options.',
    featureHighlights: [
      'Tailored branch capacity & staff allocation',
      'Custom AI Copilot query allocations',
      'Multi-legal-entity structure & consolidated tax',
      'Advanced organizational hierarchy & matrix roles',
      'Custom ERP, DMS & third-party accounting integrations',
      'White-label portal branding & custom domain mapping',
      'Dedicated enterprise technical account manager',
      'Negotiated 99.9% uptime SLA & priority support',
      'Custom data migration assistance & bespoke deployment',
    ],
    features: [
      'all_enterprise_features',
      'custom_branch_capacity',
      'custom_staff_capacity',
      'custom_ai_copilot_capacity',
      'multiple_legal_entities',
      'advanced_organizational_hierarchy',
      'custom_integrations_dms_erp',
      'whitelabel_custom_domain',
      'dedicated_account_manager',
      'negotiated_sla_agreements',
      'custom_reporting_bi',
      'data_migration_services',
      'custom_implementation_scope',
    ],
    pillarHighlights: [
      {
        title: 'Capacity & Infrastructure',
        items: ['Unlimited / custom branch capacity', 'Custom staff accounts', 'Multi-entity corporate consolidation'],
      },
      {
        title: 'Integrations & Customization',
        items: ['Custom DMS / ERP integrations', 'White-label custom portal branding', 'Bespoke reporting pipelines'],
      },
      {
        title: 'Enterprise Governance & SLAs',
        items: ['Dedicated technical account manager', 'Tailored service level agreements (SLA)', 'Guided data migration & deployment'],
      },
    ],
  },
};

/**
 * Calculates tax breakdown based on configured tax rate
 */
export function calculateSubscriptionTax(
  amount: number,
  taxRatePercent: number = DEFAULT_GST_RATE_PERCENT
) {
  const taxRate = Number(taxRatePercent) || DEFAULT_GST_RATE_PERCENT;
  const taxAmount = Math.round(((amount * taxRate) / 100) * 100) / 100;
  const totalAmount = Math.round((amount + taxAmount) * 100) / 100;

  return {
    subtotal: amount,
    taxRate,
    taxAmount,
    totalAmount,
    currency: 'INR',
  };
}
