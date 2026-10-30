import CrudTable from '../components/CrudTable'

const configs = {
  materials: {
    fields: [
      'name',
      'casNumber',
      'category',
      'supplier',
      'unit',
      'currentStock',
      'reorderLevel',
      'costPerGram',
    ],
  },

  inventory: {
    fields: [
      'name',
      'code',
      'category',
      'quantity',
      'unit',
      'reorderLevel',
      'status',
      'description',
    ],
  },

  formulas: {
    fields: [
      'name',
      'code',
      'product',
      'status',
      'currentVersion',
      'notes',
    ],
  },

  production: {
    fields: [
      'batchNo',
      'product',
      'quantity',
      'unit',
      'status',
      'productionDate',
      'operator',
      'notes',
    ],
  },

  evaluation: {
    fields: [
      'type',
      'sample',
      'product',
      'evaluator',
      'score',
      'durationHours',
      'observations',
      'date',
    ],
  },

  finance: {
    fields: [
      'type',
      'date',
      'reference',
      'party',
      'category',
      'amount',
      'description',
      'status',
    ],
  },

  documents: {
    fields: [
      'title',
      'type',
      'reference',
      'material',
      'product',
      'version',
      'expiryDate',
      'fileUrl',
      'notes',
    ],
  },

  suppliers: {
    fields: [
      'name',
      'code',
      'status',
      'description',
      'notes',
    ],
  },

  products: {
    fields: [
      'name',
      'code',
      'status',
      'description',
      'notes',
    ],
  },

  'knowledge-base': {
    fields: [
      'name',
      'code',
      'status',
      'description',
      'notes',
    ],
  },

  experiments: {
    fields: [
      'name',
      'code',
      'status',
      'description',
      'notes',
    ],
  },
}

export default function ModulePage({
  slug,
  title,
}) {
  if (slug === 'reports') {
    return (
      <CrudTable
        endpoint="finance"
        title="Financial Records"
        fields={
          configs.finance.fields
        }
      />
    )
  }

  return (
    <CrudTable
      endpoint={slug}
      title={title}
      fields={
        configs[slug]?.fields
      }
    />
  )
}