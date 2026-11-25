import React, { SVGProps } from 'react'

const MatteLogo = ({
  style = {},
  ...props
}: SVGProps<SVGSVGElement>) => (
  <svg
    width="100%"
    height="100%"
    viewBox="0 0 580 580"
    version="1.1"
    style={{
      fillRule: 'evenodd',
      clipRule: 'evenodd',
      strokeLinejoin: 'round',
      strokeMiterlimit: 1.41421,
      ...style,
    }}
    {...props}
  >
    <path d="m7.14 457.44 76.8-452.4h116.4l90.6 241.2 90-241.2h116.4l76.8 452.4h-117l-39-260.4-106.8 260.4h-46.8l-101.4-260.4-39 260.4z" />
    <rect x="7.14" y="505.68" width="567" height="67.44" />
  </svg>
)

export default MatteLogo
