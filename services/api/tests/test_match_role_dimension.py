from app.modules.matching.engine import role_overlap

PM = ["Acme | Senior Product Manager · Jan 2022 to Present"]


def test_role_overlap_separates_same_work_from_keyword_lookalikes():
    assert role_overlap("Product Manager", PM)[0] == 1.0
    assert role_overlap("Product Marketing Manager", PM)[1] is True
    # A shared generic noun ("Manager") is not the same kind of work.
    assert role_overlap("Account Manager", PM)[1] is False
    assert role_overlap("Customer Care Agent", PM) == (0.0, False)
    assert role_overlap("Anything", []) is None


def test_role_overlap_ignores_company_and_product_names():
    titles = ["AMMAG Technologies  |  Product Manager, Sonic AI Engine · Sep 2024 to Dec 2025"]
    assert role_overlap("Senior AI Researcher", titles)[1] is False
    assert role_overlap("Product Manager", titles)[0] == 1.0
