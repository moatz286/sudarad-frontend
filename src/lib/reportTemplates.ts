import type { ReportTemplate } from '../types';

const createBaseSections = (modalityLabel: string): ReportTemplate['sections'] => [
  {
    key: 'clinical',
    label: 'Clinical Information',
    type: 'clinical',
    placeholder: `Enter relevant clinical history for the ${modalityLabel} study`,
    defaultValue: '',
  },
  {
    key: 'findings',
    label: 'Findings',
    type: 'findings',
    placeholder: `Describe the ${modalityLabel} findings in detail`,
    defaultValue: '',
  },
  {
    key: 'impression',
    label: 'Impression',
    type: 'impression',
    placeholder: 'Summarize the key diagnostic impression',
    defaultValue: '',
  },
  {
    key: 'recommendation',
    label: 'Recommendation',
    type: 'recommendation',
    placeholder: 'Add follow-up or management recommendations if needed',
    defaultValue: '',
  },
];

export const MODALITY_REPORT_TEMPLATES: ReportTemplate[] = [
  {
    id: 'template-ct-default',
    modality: 'CT',
    title: 'CT General Report',
    description: 'General-purpose CT reporting template with structured findings and impression.',
    sections: createBaseSections('CT'),
    footer: 'Correlate with prior CT studies and clinical context where available.',
    isDefault: true,
  },
  {
    id: 'template-mri-default',
    modality: 'MRI',
    title: 'MRI General Report',
    description: 'MRI template optimized for narrative findings and diagnostic impression.',
    sections: createBaseSections('MRI'),
    footer: 'Recommend correlation with contrast sequences and prior MRI if clinically indicated.',
    isDefault: true,
  },
  {
    id: 'template-xray-default',
    modality: 'XRAY',
    title: 'X-Ray General Report',
    description: 'Plain radiography template for concise findings and recommendation.',
    sections: createBaseSections('X-ray'),
    footer: 'Comparison with prior radiographs is recommended when available.',
    isDefault: true,
  },
  {
    id: 'template-us-default',
    modality: 'US',
    title: 'Ultrasound General Report',
    description: 'Ultrasound template with clinical indication and sonographic findings.',
    sections: createBaseSections('ultrasound'),
    footer: 'Clinical and laboratory correlation recommended.',
    isDefault: true,
  },
  {
    id: 'template-mg-default',
    modality: 'MG',
    title: 'Mammography Report',
    description: 'Structured mammography reporting template for breast imaging workflows.',
    sections: [
      {
        key: 'clinical',
        label: 'Clinical Information',
        type: 'clinical',
        placeholder: 'Enter indication, symptoms, prior breast imaging, and risk factors',
        defaultValue: '',
      },
      {
        key: 'findings',
        label: 'Findings',
        type: 'findings',
        placeholder: 'Describe breast density, masses, calcifications, asymmetries, and architectural distortion',
        defaultValue: '',
      },
      {
        key: 'impression',
        label: 'Impression',
        type: 'impression',
        placeholder: 'Provide BI-RADS-aligned impression if applicable',
        defaultValue: '',
      },
      {
        key: 'recommendation',
        label: 'Recommendation',
        type: 'recommendation',
        placeholder: 'Recommend screening, diagnostic workup, or biopsy follow-up',
        defaultValue: '',
      },
    ],
    footer: 'BI-RADS assessment and management recommendation should be documented when applicable.',
    isDefault: true,
  },
  {
    id: 'template-generic-default',
    modality: 'DEFAULT',
    title: 'General Imaging Report',
    description: 'Fallback structured imaging report template for unsupported modalities.',
    sections: createBaseSections('imaging'),
    footer: 'Please correlate with clinical findings and prior imaging where relevant.',
    isDefault: true,
  },
];

const normalizeModality = (modality?: string) => (modality || '').trim().toUpperCase();

export const getTemplatesForModality = (modality?: string): ReportTemplate[] => {
  const normalized = normalizeModality(modality);
  const modalityTemplates = MODALITY_REPORT_TEMPLATES.filter(
    (template) => normalizeModality(template.modality) === normalized
  );

  if (modalityTemplates.length > 0) {
    return modalityTemplates;
  }

  return MODALITY_REPORT_TEMPLATES.filter((template) => template.modality === 'DEFAULT');
};

export const getDefaultTemplateForModality = (modality?: string): ReportTemplate => {
  const templates = getTemplatesForModality(modality);
  return templates.find((template) => template.isDefault) || templates[0];
};

export const buildPrefilledReportFromTemplate = (
  template: ReportTemplate,
  context: {
    patientName?: string;
    modality?: string;
    description?: string;
  }
) => {
  const sectionValues = template.sections.reduce<Record<string, string>>((accumulator, section) => {
    const value = section.defaultValue || '';
    accumulator[section.key] = value;
    return accumulator;
  }, {});

  const lines = [
    `Study: ${context.modality || template.modality} ${context.description ? `- ${context.description}` : ''}`.trim(),
    context.patientName ? `Patient: ${context.patientName}` : '',
    '',
    ...template.sections.map((section) => `${section.label}:\n${section.defaultValue || section.placeholder || ''}`),
    template.footer ? `\n${template.footer}` : '',
  ].filter(Boolean);

  return {
    content: lines.join('\n\n'),
    findings: sectionValues.findings || '',
    impression: sectionValues.impression || '',
    sectionValues,
  };
};