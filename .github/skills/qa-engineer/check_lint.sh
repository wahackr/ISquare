#!/bin/bash
# A simple wrapper to catch specific errors we care about
npm run lint --silent || echo "LINT_FAILURE: Please fix naming conventions."
