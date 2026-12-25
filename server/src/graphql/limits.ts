import { GraphQLError, Kind, type SelectionSetNode, type ValidationContext, type ValidationRule } from "graphql";
import type { ApolloServerPlugin } from "@apollo/server";

/**
 * Each top-level field can cost several Open-Meteo calls, and aliases would let
 * one request ask for hundreds (a: place(...) b: place(...) ...). The app never
 * needs more than one, so anything past this is refused before it runs.
 */
export const MAX_ROOT_FIELDS = 2;

export const limitRootFields: ValidationRule = (context: ValidationContext) => ({
  OperationDefinition(operation) {
    const count = countFields(operation.selectionSet, context, new Set());
    if (count > MAX_ROOT_FIELDS) {
      context.reportError(
        new GraphQLError(`Ask for at most ${MAX_ROOT_FIELDS} places or searches in one request.`, {
          nodes: [operation],
        }),
      );
    }
  },
});

/** Counts fields in a selection set, following fragments so they can't be used to hide extra fields. */
function countFields(selectionSet: SelectionSetNode, context: ValidationContext, seen: Set<string>): number {
  let count = 0;
  for (const selection of selectionSet.selections) {
    if (selection.kind === Kind.FIELD) count += 1;
    else if (selection.kind === Kind.INLINE_FRAGMENT) count += countFields(selection.selectionSet, context, seen);
    else if (!seen.has(selection.name.value)) {
      seen.add(selection.name.value);
      const fragment = context.getFragment(selection.name.value);
      if (fragment) count += countFields(fragment.selectionSet, context, seen);
    }
  }
  return count;
}

/**
 * Each field of a place loads its data on its own, so one upstream failure is
 * reported by every field that needed it. Keep one copy of each message.
 */
export const dedupeErrors: ApolloServerPlugin = {
  async requestDidStart() {
    return {
      async willSendResponse({ response }) {
        if (response.body.kind !== "single" || !response.body.singleResult.errors) return;
        const seen = new Set<string>();
        response.body.singleResult.errors = response.body.singleResult.errors.filter((error) => {
          const key = `${String(error.extensions?.code)}:${error.message}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      },
    };
  },
};
