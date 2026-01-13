interface SegmentRule {
  field: string;
  op: string;
  value: any;
}

interface SegmentGroup {
  type: 'AND' | 'OR';
  rules: (SegmentRule | SegmentGroup)[];
}

const WHITELISTED_FIELDS: Record<string, string> = {
  status: 'c.status',
  email: 'c.email',
  source: "c.metadata->>'source'",
  created_at: 'c.created_at',
  last_open_at: "c.metadata->>'last_open_at'",
  last_click_at: "c.metadata->>'last_click_at'",
};

const WHITELISTED_OPS = ['=', '!=', '>', '<', '>=', '<=', 'in', 'not-in', 'not-in-suppressions'];

export function buildWhereFromSegment(
  def: SegmentRule | SegmentGroup, 
  paramOffset: number = 1
): { sql: string; params: any[] } {
  const params: any[] = [];
  
  function buildCondition(rule: SegmentRule | SegmentGroup): string {
    if ('type' in rule) {
      const group = rule as SegmentGroup;
      if (!group.rules || group.rules.length === 0) {
        return '1=1';
      }
      const conditions = group.rules.map(r => buildCondition(r));
      const operator = group.type === 'AND' ? ' AND ' : ' OR ';
      return `(${conditions.join(operator)})`;
    }
    
    const { field, op, value } = rule as SegmentRule;
    
    if (!WHITELISTED_FIELDS[field]) {
      throw new Error(`Invalid field: ${field}`);
    }
    
    if (!WHITELISTED_OPS.includes(op)) {
      throw new Error(`Invalid operator: ${op}`);
    }
    
    const sqlField = WHITELISTED_FIELDS[field];
    
    if (field === 'email' && op === 'not-in-suppressions') {
      return 'c.email NOT IN (SELECT email FROM marketing.suppressions)';
    }
    
    switch (op) {
      case '=':
      case '!=':
      case '>':
      case '<':
      case '>=':
      case '<=':
        const paramNum = paramOffset + params.length;
        params.push(value);
        return `${sqlField}::text ${op} $${paramNum}::text`;
      
      case 'in':
        if (!Array.isArray(value) || value.length === 0) {
          return '1=0';
        }
        const inPlaceholders = value.map(v => {
          const num = paramOffset + params.length;
          params.push(v);
          return `$${num}::text`;
        });
        return `${sqlField}::text IN (${inPlaceholders.join(', ')})`;
      
      case 'not-in':
        if (!Array.isArray(value) || value.length === 0) {
          return '1=1';
        }
        const notInPlaceholders = value.map(v => {
          const num = paramOffset + params.length;
          params.push(v);
          return `$${num}::text`;
        });
        return `${sqlField}::text NOT IN (${notInPlaceholders.join(', ')})`;
      
      default:
        throw new Error(`Unhandled operator: ${op}`);
    }
  }
  
  const sql = buildCondition(def);
  return { sql, params };
}
