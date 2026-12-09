#!/bin/bash

# The plugin's own tests inside PKP's continuous integration: the browser tests
# (when the plugin has them), then the unit tests against the database of the
# matrix (MySQL and PostgreSQL). Neither may be skipped because the other
# failed, so the status of both is kept and the worst one is returned.

set +e
status=0

cypress=skipped
if ls plugins/generic/multipleReviewers/cypress/tests/functional/*.cy.js >/dev/null 2>&1; then
	# Electron comes with Cypress itself: the Chrome of a runner may be newer than Cypress can drive.
	npx cypress run  --headless --browser electron  --config '{"specPattern":["plugins/generic/multipleReviewers/cypress/tests/functional/*.cy.js"]}'
	cypress=$?
	[ $cypress -ne 0 ] && status=$cypress
fi

php lib/pkp/lib/vendor/bin/phpunit --configuration lib/pkp/tests/phpunit.xml --no-coverage plugins/generic/multipleReviewers/tests
phpunit=$?
[ $phpunit -ne 0 ] && status=$phpunit

echo "tests.sh: cypress=$cypress phpunit=$phpunit"
return $status
