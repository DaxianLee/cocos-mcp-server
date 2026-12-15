/**
 * Tool Guide type definitions
 */

export interface ParamDef {
    type: string;        // "string" | "number" | "boolean" | "object" | "array" | "any"
    req?: boolean;       // true = required (omit = optional)
    desc: string;
    enum?: string[];
    default?: any;
    example?: any;
}

export interface ActionExample {
    title?: string;
    input: Record<string, any>;
    output?: string;
}

export interface ActionGuide {
    desc: string;
    params?: Record<string, ParamDef>;
    returns?: string;
    notes?: string[];
    example?: ActionExample;
    examples?: ActionExample[];
    see?: string[];
}

export interface ToolGuide {
    desc: string;
    actions: Record<string, ActionGuide>;
}
