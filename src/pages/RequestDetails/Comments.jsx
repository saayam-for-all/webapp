import avatar from "../../assets/avatar.jpg";
import React from "react";
import { useTranslation } from "react-i18next";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import IconButton from "@mui/material/IconButton";
import StandardButton from "#components/StandardButton/StandardButton";

const COMMENT_MAX_LENGTH = 200;

const Comments = ({
  name,
  message,
  date,
  onEdit,
  onDelete,
  isEditing = false,
  editValue = "",
  onEditChange,
  onSaveEdit,
  onCancelEdit,
  isSaving = false,
  actionsDisabled = false,
}) => {
  const { t } = useTranslation();

  return (
    <section className="bg-white p-4 mb-3 rounded-lg shadow-sm">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center">
          <img className="mr-2 w-8 h-8 rounded-full" src={avatar} alt={name} />
          <p className="text-sm text-gray-900 font-semibold">{name}</p>
        </div>
        <p className="text-sm text-gray-600">{date}</p>
      </div>
      {isEditing ? (
        <div className="mt-2">
          <textarea
            value={editValue}
            onChange={(e) => onEditChange?.(e.target.value)}
            rows={3}
            maxLength={COMMENT_MAX_LENGTH}
            aria-label={t("EDIT_COMMENT")}
            disabled={isSaving}
            className="w-full px-4 py-3 bg-gray-100 outline-none border-2 border-white
                       text-gray-600 text-sm rounded
                       focus:border-black focus:outline-none resize-none"
          />
          <div className="text-xs text-gray-500 mt-1 text-right">
            {editValue.length}/{COMMENT_MAX_LENGTH}
          </div>
          <div className="flex justify-end mt-2 gap-2">
            <StandardButton
              text={t("SAVE")}
              onClick={onSaveEdit}
              variant="primary"
              disabled={isSaving || !editValue.trim()}
            />
            <StandardButton
              text={t("CANCEL")}
              onClick={onCancelEdit}
              variant="secondary"
              disabled={isSaving}
            />
          </div>
        </div>
      ) : (
        <>
          <div className="mt-2">
            <p className="text-gray-700">{message}</p>
          </div>
          <div className="flex justify-end mt-2 gap-1">
            <IconButton
              size="small"
              onClick={onEdit}
              aria-label="edit comment"
              disabled={actionsDisabled}
            >
              <EditIcon
                fontSize="small"
                className="text-blue-500 hover:text-blue-600"
              />
            </IconButton>
            <IconButton
              size="small"
              onClick={onDelete}
              aria-label="delete comment"
              disabled={actionsDisabled}
            >
              <DeleteIcon
                fontSize="small"
                className="text-red-500 hover:text-red-600"
              />
            </IconButton>
          </div>
        </>
      )}
    </section>
  );
};

export default Comments;
