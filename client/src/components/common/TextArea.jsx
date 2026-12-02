const TextArea = ({ label, error, ...props }) => {
  return (
    <div className="form-group">
      {label && (
        <label className="form-label">
          {label}
        </label>
      )}

      <textarea
        {...props}
        rows={4}
        className={`form-textarea ${
          error ? "error" : ""
        }`}
      />

      {error && (
        <span className="form-error">{error}</span>
      )}
    </div>
  );
};

export default TextArea;
