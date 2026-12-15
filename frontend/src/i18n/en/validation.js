// Validation messages from the API (422) as readable sentences (utils/validationMessages.js).
// `fields`: the API field names people can get wrong, as words. A field not listed here is
// shown by the English humanizer ("owner_name" -> "Owner name").
export default {
  thisField: "This field",
  // UX review (UX-17): checked on screen, next to the field, before saving.
  endBeforeStart: "The end date can't be before the start date.",
  // Read by screen readers after a required field's label ("Name *").
  requiredMark: "Required",
  fields: {
    name: "Name",
    description: "Description",
    category_id: "Category",
    owner_id: "Owner",
    owner_name: "Owner name",
    owner_user_id: "Owner user",
    idea_id: "Idea",
    planning_id: "Planning",
    start_date: "Start date",
    due_date: "Due date",
    email: "Email",
    password: "Password",
    current_password: "Current password",
    new_password: "New password",
    confirm_password: "Confirm password",
    role: "Role",
    color: "Color",
    details: "Details",
    status: "Status",
    position: "Position",
    language: "Language",
    checklist_items: "Checklist items",
  },
  atMost: "{{field}} must be at most {{max}} characters.",
  empty: "{{field}} cannot be empty.",
  atLeast: "{{field}} must be at least {{min}} characters.",
  required: "{{field}} is required.",
  date: "{{field}} must be a valid date.",
  invalid: "{{field}} is invalid.",
  enum: "{{field}} has an invalid value.",
};
