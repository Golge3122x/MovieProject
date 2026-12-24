using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class ActorListDTO
    {
        public int ActorID { get; set; }
        public string FullName { get; set; } = string.Empty;
        public string PhotoPath { get; set; } = string.Empty;
    }
}
