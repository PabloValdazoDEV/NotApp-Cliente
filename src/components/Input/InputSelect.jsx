export default function InputSelect({ register, required, nameRegister, options, className = "", ...rest }) {
  return (
    <div className="flex flex-col gap-1">
      <select
        {...register(nameRegister, { required })}
        id={nameRegister}
        {...rest}
        className={`notapp-input-select w-full bg-white border border-gray-300 rounded-lg py-3 px-3 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-primary)] text-gray-700 ${className}`}
      >
        {Object.entries(options).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
