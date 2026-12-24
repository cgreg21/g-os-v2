import type {ConfigurationField, FieldSection} from '../../widget-system/models/instances.ts';

/** A row of the form: a field alone, a switch that holds its options, or a folded block of fields (without `field`). */
export interface FormItem {
    readonly key: string;
    readonly title: string;
    readonly subtitle: string;
    readonly field: ConfigurationField | null;
    readonly options: readonly ConfigurationField[];
}

export interface FormGroup {
    readonly title: string;
    readonly items: readonly FormItem[];
}

/** The section of a field: colours and fonts belong to the appearance unless the widget says otherwise. */
const sectionOf = (field: ConfigurationField): FieldSection =>
    field.section === 'appearance' || field.section === 'content' ? field.section
        : field.type === 'color' || field.type === 'font' ? 'appearance' : 'content';

interface Condition {
    readonly field: ConfigurationField;
    readonly value: unknown;
}

const accepted = ({value}: Condition): readonly unknown[] => (Array.isArray(value) ? value : [value]);

/** The fields a field depends on, with the values it waits for. An unknown field is no condition. */
function conditionsOf(fields: readonly ConfigurationField[], field: ConfigurationField): Condition[] {
    return Object.entries(field.when ?? {}).flatMap(([key, value]) => {
        const required = key !== field.key && fields.find(other => other.key === key);
        return required ? [{field: required, value}] : [];
    });
}

/** The switch that holds a field as one of its options: the one it waits for, when they are side by side. */
function switchOf(fields: readonly ConfigurationField[], field: ConfigurationField): ConfigurationField | null {
    const condition = conditionsOf(fields, field)[0];
    return !field.block && condition?.field.type === 'switch' && condition.value === true && !condition.field.block
        && conditionsOf(fields, condition.field).length === 0 && sectionOf(condition.field) === sectionOf(field) ? condition.field : null;
}

/** The groups of a section, in the order the widget declares its fields. */
export function formGroups(fields: readonly ConfigurationField[], section: FieldSection): FormGroup[] {
    const groups = new Map<string, FormItem[]>();
    for (const field of fields) {
        if (sectionOf(field) !== section || switchOf(fields, field)) continue;
        const title = field.group ?? '';
        const items = groups.get(title) ?? [];
        groups.set(title, items);
        if (!field.block) {
            items.push({key: field.key, title: field.title, subtitle: field.subtitle ?? '', field,
                options: fields.filter(other => switchOf(fields, other) === field)});
        } else if (!items.some(item => !item.field && item.title === field.block)) {
            items.push({key: `block:${field.block}`, title: field.block, subtitle: '', field: null, options: fields.filter(other =>
                other.block === field.block && (other.group ?? '') === title && sectionOf(other) === section)});
        }
    }
    return [...groups].map(([title, items]) => ({title, items}));
}

/** Whether a field has an effect with these values: the fields it depends on have the right values, and an effect themselves. */
export function hasEffect(fields: readonly ConfigurationField[], values: Readonly<Record<string, unknown>>, field: ConfigurationField, depth = 0): boolean {
    return conditionsOf(fields, field).every(condition => accepted(condition).includes(values[condition.field.key])
        && (depth > 8 || hasEffect(fields, values, condition.field, depth + 1)));
}
