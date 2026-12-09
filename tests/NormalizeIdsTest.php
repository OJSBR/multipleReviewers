<?php

/**
 * @file plugins/generic/multipleReviewers/tests/NormalizeIdsTest.php
 *
 * Copyright (c) 2026 OJSBR (https://ojsbr.com)
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * @class NormalizeIdsTest
 *
 * @brief The reviewer ids sent by the form: only positive integers, in the order
 *        they were selected, without repetitions.
 */

namespace APP\plugins\generic\multipleReviewers\tests;

use APP\plugins\generic\multipleReviewers\classes\MultipleReviewersForm;
use PKP\tests\PKPTestCase;

class NormalizeIdsTest extends PKPTestCase
{
    public function testKeepsTheOrderAndDropsRepetitions(): void
    {
        $this->assertSame([7, 3, 12], MultipleReviewersForm::normalizeIds(['7', '3', '7', '12', '3']));
    }

    public function testDropsWhatIsNotAPositiveInteger(): void
    {
        $this->assertSame([5], MultipleReviewersForm::normalizeIds(['0', '-2', 'abc', '1.5', '', null, ['9'], ' 5 ']));
    }

    public function testAcceptsASingleValueOrNothing(): void
    {
        $this->assertSame([4], MultipleReviewersForm::normalizeIds('4'));
        $this->assertSame([], MultipleReviewersForm::normalizeIds(null));
    }

    public function testCapsAreAboveWhatAnEditorSelectsByHand(): void
    {
        $this->assertGreaterThanOrEqual(10, MultipleReviewersForm::MAX_REVIEWERS);
    }
}
