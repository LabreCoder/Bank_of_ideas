"""
Shared loading options (B08).

PlanningResponse includes idea -> category/owner and checklist_items. Without loading
everything together, each planning fired extra queries for category and owner
(N+1). It lives in its own module because planning_service and cycle_service use it and
planning_service already imports cycle_service.
"""
from sqlalchemy.orm import joinedload

from models.idea import Idea
from models.planning import Planning


def planning_load_options(*parent_path):
    """
    joinedloads to build a PlanningResponse in a single query.

    `parent_path` is the path to the plannings when they are not the main entity
    of the query, e.g. planning_load_options(Cycle.plannings).
    """

    def _from_parent(attr):
        option = None
        for step in parent_path:
            option = joinedload(step) if option is None else option.joinedload(step)
        return joinedload(attr) if option is None else option.joinedload(attr)

    return [
        _from_parent(Planning.idea).joinedload(Idea.category),
        _from_parent(Planning.idea).joinedload(Idea.owner),
        _from_parent(Planning.checklist_items),
    ]
