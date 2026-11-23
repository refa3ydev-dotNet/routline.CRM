"use client";

import React from "react";
import clsx from "clsx";

const types = {
  default: "bg-background-100 shadow-border rounded-md",
  tooltip: "bg-background-100 shadow-tooltip rounded-md",
  menu: "bg-background-100 shadow-menu rounded-xl",
  modal: "bg-background-100 shadow-modal rounded-xl",
  fullscreen: "bg-background-100 shadow-fullscreen rounded-2xl",
};

export interface MaterialProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: keyof typeof types;
  ref?: React.Ref<HTMLDivElement>;
}

export const Material = ({
  type = "default",
  className,
  children,
  ref,
  ...rest
}: MaterialProps) => {
  return (
    <div ref={ref} className={clsx(types[type], className)} {...rest}>
      {children}
    </div>
  );
};
